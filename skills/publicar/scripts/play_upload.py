#!/usr/bin/env python3
"""Sube un AAB a Google Play con la Edits API (skill /publicar, ORQ-1003).

Sirve para CUALQUIER app: pasa el package como primer argumento
(com.ejemplo.app, ...). La skill /publicar lo corre con: python3 play_upload.py <package> <aab> <track>.

Credenciales: variable PLAY_SERVICE_ACCOUNT_JSON (ruta al JSON de la cuenta de
servicio). Default: ~/Documents/Keystores/play-service-account.json. El script
nunca imprime el contenido de la llave.

Flujo: edits.insert -> edits.bundles.upload (resumable) -> edits.tracks.update
-> edits.commit. Si algo falla antes del commit, el edit se borra.

Requiere: python3 -m pip install --user google-api-python-client google-auth
"""
import argparse
import json
import os
import sys

DEFAULT_KEY = os.path.expanduser("~/Documents/Keystores/play-service-account.json")
SCOPE = "https://www.googleapis.com/auth/androidpublisher"


def fail(msg, code=1):
    print(f"ERROR: {msg}", file=sys.stderr)
    sys.exit(code)


def explain_http_error(e, package):
    status = getattr(e.resp, "status", "?")
    try:
        detail = json.loads(e.content.decode("utf-8"))["error"]
        reason = detail.get("message", "")
    except Exception:
        reason = str(e)
    low = reason.lower()
    if status in (401, 403) or "does not have permission" in low:
        hint = ("La cuenta de servicio no tiene permiso sobre la app. Revisa en Play Console "
                "(Usuarios y permisos) que este invitada con permisos de lanzamiento sobre "
                f"{package} y que la Google Play Android Developer API este habilitada en GCP. "
                "Play puede tardar en propagar el permiso.")
    elif status == 404:
        hint = (f"Paquete {package} no encontrado para esta cuenta (paquete mal escrito, app "
                "sin acceso para la cuenta de servicio o permiso aun sin propagar).")
    elif "version code" in low and ("already" in low or "used" in low):
        hint = "versionCode duplicado: sube el versionCode en build.gradle y genera un AAB nuevo."
    elif "draft app" in low or "only releases with status draft" in low:
        hint = "La app aun esta en borrador en Play: usa --draft."
    else:
        hint = ""
    msg = f"Play API HTTP {status}: {reason}"
    if hint:
        msg += f"\n  Pista: {hint}"
    return msg


def main():
    p = argparse.ArgumentParser(description="Sube un AAB a Google Play (Edits API).")
    p.add_argument("package", help="applicationId, p. ej. com.ejemplo.app")
    p.add_argument("aab", help="ruta al .aab")
    p.add_argument("track", help="internal | alpha | beta | production | <track personalizado>")
    p.add_argument("--notes-file", help="archivo de texto con las notas de version")
    p.add_argument("--notes", help="notas de version en linea (alternativa a --notes-file)")
    p.add_argument("--language", default="es-MX", help="idioma de las notas (default es-MX)")
    p.add_argument("--name", help="nombre del release (default: versionName del AAB no se lee; usa versionCode)")
    p.add_argument("--draft", action="store_true", help="deja el release en borrador en vez de completed")
    p.add_argument("--rollout", type=float, help="fraccion de despliegue 0-1 (status inProgress)")
    args = p.parse_args()

    key = os.path.expanduser(os.environ.get("PLAY_SERVICE_ACCOUNT_JSON", DEFAULT_KEY))
    if not os.path.isfile(key):
        fail(f"no existe la llave JSON de la cuenta de servicio: {key} "
             "(define PLAY_SERVICE_ACCOUNT_JSON)")
    if not os.path.isfile(args.aab):
        fail(f"no existe el AAB: {args.aab}")

    notes = None
    if args.notes_file:
        if not os.path.isfile(args.notes_file):
            fail(f"no existe el archivo de notas: {args.notes_file}")
        with open(args.notes_file, encoding="utf-8") as f:
            notes = f.read().strip()
    elif args.notes:
        notes = args.notes.strip()
    if notes and len(notes) > 500:
        fail(f"las notas miden {len(notes)} caracteres; Play permite 500 por idioma")

    try:
        from google.oauth2 import service_account
        from googleapiclient.discovery import build
        from googleapiclient.errors import HttpError
        from googleapiclient.http import MediaFileUpload
    except ImportError:
        fail("faltan dependencias: python3 -m pip install --user "
             "google-api-python-client google-auth")

    try:
        creds = service_account.Credentials.from_service_account_file(key, scopes=[SCOPE])
    except Exception as e:  # llave corrupta, campos faltantes
        fail(f"llave JSON invalida ({type(e).__name__}); revisa {key}")
    print(f"Cuenta de servicio: {creds.service_account_email}")

    service = build("androidpublisher", "v3", credentials=creds, cache_discovery=False)
    edits = service.edits()
    edit_id = None
    try:
        edit_id = edits.insert(packageName=args.package, body={}).execute()["id"]
        print(f"edits.insert OK (edit {edit_id})")

        size_mb = os.path.getsize(args.aab) / 1e6
        print(f"Subiendo {os.path.basename(args.aab)} ({size_mb:.1f} MB)...")
        media = MediaFileUpload(args.aab, mimetype="application/octet-stream",
                                resumable=True, chunksize=8 * 1024 * 1024)
        req = edits.bundles().upload(packageName=args.package, editId=edit_id, media_body=media)
        resp = None
        while resp is None:
            status, resp = req.next_chunk()
            if status:
                print(f"  {int(status.progress() * 100)}%")
        code = resp["versionCode"]
        print(f"edits.bundles.upload OK: versionCode {code}, sha256 {resp.get('sha256', '?')[:16]}...")

        if args.rollout is not None:
            if not 0 < args.rollout < 1:
                fail("--rollout debe estar entre 0 y 1 (exclusivo)")
            status_name = "inProgress"
        elif args.draft:
            status_name = "draft"
        else:
            status_name = "completed"
        release = {"name": args.name or str(code), "versionCodes": [str(code)], "status": status_name}
        if args.rollout is not None:
            release["userFraction"] = args.rollout
        if notes:
            release["releaseNotes"] = [{"language": args.language, "text": notes}]
        edits.tracks().update(packageName=args.package, editId=edit_id, track=args.track,
                              body={"track": args.track, "releases": [release]}).execute()
        print(f"edits.tracks.update OK: track={args.track} status={status_name}")

        done = edits.commit(packageName=args.package, editId=edit_id).execute()
        edit_id = None  # ya confirmado
        print(f"edits.commit OK (edit {done.get('id')})")
        print(f"LISTO: {args.package} versionCode {code} en {args.track} ({status_name}).")
    except HttpError as e:
        if edit_id:
            try:
                edits.delete(packageName=args.package, editId=edit_id).execute()
            except Exception:
                pass
        fail(explain_http_error(e, args.package), 2)


if __name__ == "__main__":
    main()
