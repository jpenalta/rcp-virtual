#!/usr/bin/env python3
"""Serve a aplicación por HTTPS na rede local, para abrila nas Quest 2.

Uso:  python3 servidor.py [porto]        (por defecto, 8443)
"""
import functools
import http.server
import pathlib
import socket
import ssl
import subprocess
import sys

RAIZ = pathlib.Path(__file__).resolve().parent
CERT, CHAVE = RAIZ / ".certs" / "cert.pem", RAIZ / ".certs" / "chave.pem"


def ip_local():
    # Non envía nada: só pregunta ao sistema que interface usaría.
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(("192.0.2.1", 9))
            return s.getsockname()[0]
        except OSError:
            return "127.0.0.1"


def crea_certificado(ip):
    marca = CERT.parent / "ip.txt"
    if CERT.exists() and CHAVE.exists() and marca.exists() and marca.read_text() == ip:
        return
    CERT.parent.mkdir(mode=0o700, exist_ok=True)
    subprocess.run(
        ["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "825",
         "-keyout", str(CHAVE), "-out", str(CERT), "-subj", "/CN=Simulador RCP",
         "-addext", f"subjectAltName=IP:{ip},IP:127.0.0.1,DNS:localhost"],
        check=True, capture_output=True)
    CHAVE.chmod(0o600)
    marca.write_text(ip)


class Manexador(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}
    timeout = 30

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *a):
        pass


class Servidor(http.server.ThreadingHTTPServer):
    contexto = None

    def finish_request(self, request, client_address):
        # O saúdo TLS faise no fío de cada cliente, para que un lento non bloquee o resto.
        request.settimeout(30)
        try:
            with self.contexto.wrap_socket(request, server_side=True) as s:
                super().finish_request(s, client_address)
        except (ssl.SSLError, OSError):
            pass  # normal mentres o navegador non acepta o certificado


def main():
    porto = int(sys.argv[1]) if len(sys.argv) > 1 else 8443
    ip = ip_local()
    crea_certificado(ip)
    Servidor.contexto = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    Servidor.contexto.load_cert_chain(CERT, CHAVE)
    with Servidor(("0.0.0.0", porto), functools.partial(Manexador, directory=str(RAIZ / "app"))) as s:
        print(f"Nas Quest 2 (mesma wifi):  https://{ip}:{porto}\nNeste ordenador:           https://localhost:{porto}\nCtrl+C para parar.", flush=True)
        try:
            s.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
