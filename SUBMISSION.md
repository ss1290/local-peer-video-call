# Local Video Call — Assignment Submission Notes

## Deliverables

- React Native TypeScript source: `App.tsx`, `src/`
- Native Android Kotlin signaling implementation: `android/app/src/main/java/com/localvideocall/`
- Standalone APK: `android/app/build/outputs/apk/release/app-release.apk`
- Two-device demonstration video: `submission/two-device-video-call-demo.mp4`
- This document and the architecture/signaling flow below

## Setup

Requirements: Node.js, Android Studio, Android SDK, NDK 28.2.13676358, and two physical Android devices.

```powershell
npm install
npm run lint
npx tsc --noEmit
cd android
.\gradlew.bat assembleRelease
```

The standalone APK is generated at `android/app/build/outputs/apk/release/app-release.apk`. Install it on both Android devices. Connect both devices to the same Wi-Fi or mobile hotspot.

## Architecture and signaling flow

```mermaid
sequenceDiagram
  participant Host as Host Android device
  participant HS as Kotlin local signaling server
  participant Client as Client Android device
  participant RN as React Native + WebRTC

  Host->>HS: startLocalServer()
  HS-->>Host: room ID, local IP, port
  Client->>HS: connectToHost(ip, port)
  Client->>RN: create local media and peer connection
  Client->>HS: SDP offer + ICE candidates
  HS->>Host: signalingMessage events
  Host->>HS: SDP answer + ICE candidates
  HS->>Client: signalingMessage events
  Host<<->>Client: direct WebRTC audio/video streams
```

The Host runs the local Kotlin signaling socket. Signaling carries SDP and ICE data only; media is exchanged directly by WebRTC using local host candidates. No cloud backend, Firebase, STUN/TURN, or external server is used.

## Connection and lifecycle handling

- Host and Client use explicit connection status messages.
- Socket read loops emit peer-connect, signaling-message, and peer-disconnect events.
- Camera and microphone permissions are requested before media capture.
- Media tracks are stopped when the call ends or the screen is left.
- Peer connections are closed during cleanup.
- Permission denial and invalid IP/port input are surfaced as status errors.
- The app uses React Native New Architecture and Hermes.

## Dependencies

- React Native 0.89.1
- TypeScript
- `react-native-webrtc`
- `react-native-safe-area-context`
- Zustand for session state

## Test checklist

- [ ] Host starts and stops local server
- [ ] Client connects using Host IP and port
- [ ] Camera and microphone permissions granted/denied
- [ ] SDP offer/answer and ICE candidates exchanged
- [ ] Two-way video and audio verified
- [ ] Mute/unmute verified
- [ ] Camera enable/disable verified
- [x] Camera enable/disable verified
- [ ] Call termination from either device
- [ ] Network disconnect/reconnect tested
- [ ] Background/foreground tested
- [ ] Resources released after call

## Known limitations

- Local-network connectivity is limited to devices that can route directly over the same Wi-Fi or hotspot.
- Local host ICE candidates do not provide internet/NAT traversal.
- Device and Android-version differences may affect camera and audio behavior.
- The current build provides camera enable/disable; a dedicated front/back camera switch is not included.
- Final validation must be performed on two physical Android devices.
