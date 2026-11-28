# AnimePlex companion (private test)

Android client: [Animeplex-V1 / oldap2copy](https://github.com/Abhishekred/Animeplex-V1/tree/oldap2copy).
This branch uses the existing OpenJarvis API; no new server routes are required.

## Private server setup

Deploy OpenJarvis on a trusted machine with a supported inference engine and an installed/available model. See the repository installation docs and `jarvis serve --help`. The existing Docker Compose setup uses Ollama; select and install a model supported by your machine before testing. Configure `OPENJARVIS_API_KEY` with a random private key (the compose example suggests `openssl rand -hex 32`). Do not commit keys.

Expose only a TLS-protected HTTPS endpoint to your own trusted clients, via a reverse proxy or private VPN, and firewall the internal ports (including Ollama). Do not expose Ollama or the plain HTTP server to the internet. Restrict server-side tools and permissions to those needed for this test. The OpenJarvis server key is privileged and must not be distributed in a public APK.

The companion asks for the HTTPS base URL, exact model ID, and private bearer token. Requests use POST /v1/chat/completions, stream=false, messages and max_tokens. The token is kept only in app process memory; the URL and model are saved on the device. Conversation context is limited to recent turns within the open chat screen. No AnimePlex user credentials or watch history are sent.

## Test checklist

1. Confirm authenticated chat works on the private server.
2. Open the companion from the AnimePlex homepage.
3. Enter the server URL, model ID, and private key and send a message.
4. Enable floating outside AnimePlex and grant Android overlay permission.
5. Press Home, switch apps, drag the companion, tap it to chat, and test the stop button.
6. Verify normal playback and login. Force-stop or device process termination can end the overlay; no boot autostart is included.

This is a private prototype, not a production multi-user deployment. Before distributing the APK, add a narrow authenticated per-user gateway, rate limits, isolated conversations and safe tool restrictions. Never embed a shared OpenJarvis server key. Supabase integration, persistent AI memory and richer animations are not included yet.
