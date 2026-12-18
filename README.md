# Local Peer Video Call

Android-only local peer-to-peer video/audio calling application built with React Native, TypeScript, Kotlin, and WebRTC.

## Assignment deliverables

- Standalone APK: [`submission/app-release.apk`](submission/app-release.apk)
- Two-device demonstration: [`submission/two-device-video-call-demo.mp4`](submission/two-device-video-call-demo.mp4)
- Architecture, signaling flow, lifecycle notes, setup, and limitations: [`SUBMISSION.md`](SUBMISSION.md)

## Features

- Host and Client roles on the same Wi-Fi or hotspot
- Local Kotlin TCP signaling server with SDP offer/answer and ICE candidate exchange
- Two-way WebRTC video and audio
- Camera and microphone controls, camera enable/disable, call end, and connection status
- React Native New Architecture and Hermes enabled
- Runtime camera/microphone permissions and resource cleanup on unmount

## Run from source

Install Android Studio, Android SDK, JDK 17, Node.js, and the Android SDK/NDK versions used by the project. Then:

```powershell
npm install
npx react-native start
npx react-native run-android
```

For a standalone APK that does not require Metro:

```powershell
cd android
.\gradlew.bat clean :app:assembleRelease
```

The APK is generated at `android/app/build/outputs/apk/release/app-release.apk`.

## Two-phone test

1. Install the release APK on both Android phones and connect both to the same Wi-Fi/hotspot.
2. On phone 1 choose **Host**, start preview, and start hosting. Share the displayed IP and port.
3. On phone 2 choose **Client**, enter the host endpoint, connect, and start the call.
4. Grant camera and microphone permissions on both phones and verify video, audio, mute, camera, and end-call controls.

See [`SUBMISSION.md`](SUBMISSION.md) for the signaling diagram, lifecycle behavior, known limitations, and submission checklist.
