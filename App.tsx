/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  Pressable,
  View,
  NativeModules,
  PermissionsAndroid,
  Platform,
  DeviceEventEmitter,
  ScrollView,
  Keyboard,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  mediaDevices,
  RTCView,
  MediaStream,
  RTCPeerConnection,
  RTCSessionDescription,
  RTCIceCandidate,
} from 'react-native-webrtc';
import { useSessionStore } from './src/store/sessionStore';

const { LocalSignaling } = NativeModules;

function App() {
  const selectedMode = useSessionStore(state => state.mode);
  const mode = selectedMode ?? 'home';
  const setSession = useSessionStore(state => state.setSession);
  const setMode = (value: 'home' | 'host' | 'client') =>
    setSession({ mode: value === 'home' ? null : value });
  const resetSession = useSessionStore(state => state.reset);
  const [ip, setIp] = React.useState('');
  const status = useSessionStore(state => state.status);
  const setStatus = React.useCallback(
    (value: string) => setSession({ status: value }),
    [setSession],
  );
  const [localStream, setLocalStream] = React.useState<MediaStream | null>(
    null,
  );
  const [muted, setMuted] = React.useState(false);
  const [cameraEnabled, setCameraEnabled] = React.useState(true);
  const [remoteCameraEnabled, setRemoteCameraEnabled] = React.useState(true);
  const [remoteMuted, setRemoteMuted] = React.useState(false);
  const [signalingConnected, setSignalingConnected] = React.useState(false);
  const [remoteStream, setRemoteStream] = React.useState<MediaStream | null>(
    null,
  );
  const isConnected = signalingConnected;
  const sendControl = React.useCallback((action: string) => {
    LocalSignaling?.sendSignalingMessage?.(JSON.stringify({ type: 'control', action }));
  }, []);
  const peerRef = React.useRef<RTCPeerConnection | null>(null);
  const makePeer = React.useCallback((stream: MediaStream) => {
    const peer = new RTCPeerConnection({ iceServers: [] });
    stream.getTracks().forEach(track => peer.addTrack(track, stream));
    peer.onicecandidate = (event: any) => {
      if (event.candidate)
        LocalSignaling.sendSignalingMessage(
          JSON.stringify({ type: 'candidate', candidate: event.candidate }),
        );
    };
    peer.ontrack = (event: any) => {
      if (event.streams?.[0]) {
        setRemoteStream(event.streams[0]);
        setStatus('In call');
      }
    };
    peerRef.current = peer;
    return peer;
  }, [setStatus]);
  React.useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(
      'signalingMessage',
      async (event: any) => {
        try {
          const signal = JSON.parse(event.message);
          if (signal.type === 'control') {
            if (signal.action === 'camera-off') setRemoteCameraEnabled(false);
            if (signal.action === 'camera-on') setRemoteCameraEnabled(true);
            if (signal.action === 'mute') setRemoteMuted(true);
            if (signal.action === 'unmute') setRemoteMuted(false);
            if (signal.action === 'end-call') {
              peerRef.current?.close();
              peerRef.current = null;
              setRemoteStream(null);
              localStream?.getTracks().forEach(track => track.stop());
              setLocalStream(null);
              setSignalingConnected(false);
              setStatus('Peer ended the call');
            }
            return;
          }
          if (!localStream) return;
          const peer = peerRef.current ?? makePeer(localStream);
          if (signal.type === 'offer') {
            await peer.setRemoteDescription(new RTCSessionDescription(signal));
            const answer = await peer.createAnswer();
            await peer.setLocalDescription(answer);
            await LocalSignaling.sendSignalingMessage(JSON.stringify(answer));
          } else if (signal.type === 'answer')
            await peer.setRemoteDescription(new RTCSessionDescription(signal));
          else if (signal.type === 'candidate')
            await peer.addIceCandidate(new RTCIceCandidate(signal.candidate));
        } catch {
          setStatus('Signaling message failed');
        }
      },
    );
    return () => subscription.remove();
  }, [localStream, makePeer, setStatus]);
  const startPreview = async () => {
    try {
      if (Platform.OS === 'android') {
        const permissions = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.CAMERA,
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        ]);
        if (
          Object.values(permissions).some(
            value => value !== PermissionsAndroid.RESULTS.GRANTED,
          )
        ) {
          setStatus('Camera and microphone permissions are required');
          return;
        }
      }
      const stream = await mediaDevices.getUserMedia({
        audio: true,
        video: { facingMode: 'user', width: 640, height: 480, frameRate: 30 },
      });
      setLocalStream(stream);
      setStatus('Local media ready');
    } catch {
      setStatus('Unable to access camera or microphone');
    }
  };
  React.useEffect(
    () => () => {
      localStream?.getTracks().forEach(track => track.stop());
    },
    [localStream],
  );
  const endPreview = () => {
    peerRef.current?.close();
    peerRef.current = null;
    remoteStream?.getTracks().forEach(track => track.stop());
    setRemoteStream(null);
    localStream?.getTracks().forEach(track => track.stop());
    setLocalStream(null);
    setStatus('Call ended');
  };
  const leaveSession = async () => {
    Keyboard.dismiss();
    endPreview();
    try {
      await LocalSignaling?.stopLocalServer?.();
    } catch {}
    resetSession();
    setSignalingConnected(false);
  };
  const endCall = async () => {
    sendControl('end-call');
    endPreview();
    setSignalingConnected(false);
    try {
      await LocalSignaling?.stopLocalServer?.();
    } catch {}
    setStatus('Call ended');
  };
  const startCall = async () => {
    if (!localStream) await startPreview();
    const stream = localStream;
    if (!stream) return;
    const peer = makePeer(stream);
    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);
    await LocalSignaling.sendSignalingMessage(JSON.stringify(offer));
    setStatus('Calling host…');
  };
  const toggleMute = () => {
    localStream?.getAudioTracks().forEach(track => {
      track.enabled = muted;
    });
    const nextMuted = !muted;
    setMuted(nextMuted);
    sendControl(nextMuted ? 'mute' : 'unmute');
  };
  const toggleCamera = () => {
    localStream?.getVideoTracks().forEach(track => {
      track.enabled = !cameraEnabled;
    });
    const nextEnabled = !cameraEnabled;
    setCameraEnabled(nextEnabled);
    sendControl(nextEnabled ? 'camera-on' : 'camera-off');
  };
  if (mode === 'home')
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.safe}>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.container}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.title}>Local Video Call</Text>
            <Text style={styles.subtitle}>
              Peer-to-peer calling over local Wi-Fi
            </Text>
            <Pressable
              style={styles.primary}
              onPress={() => {
                setMode('host');
                setStatus('Ready to start local server');
              }}
            >
              <Text style={styles.buttonText}>Host a call</Text>
            </Pressable>
            <Pressable
              style={styles.secondary}
              onPress={() => setMode('client')}
            >
              <Text style={styles.secondaryText}>Join a call</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.title}>
            {mode === 'host' ? 'Host' : 'Join host'}
          </Text>
          <Text style={styles.status}>{status}</Text>
          {localStream && (
            cameraEnabled ? (
              <RTCView
                streamURL={localStream.toURL()}
                style={styles.preview}
                objectFit="cover"
              />
            ) : (
              <View style={[styles.preview, styles.cameraOff]}>
                <Text style={styles.cameraOffText}>Camera off</Text>
              </View>
            )
          )}
          {remoteStream && (
            remoteCameraEnabled ? (
              <RTCView
                streamURL={remoteStream.toURL()}
                style={styles.preview}
                objectFit="cover"
              />
            ) : (
              <View style={[styles.preview, styles.cameraOff]}>
                <Text style={styles.cameraOffText}>Peer camera off</Text>
              </View>
            )
          )}
          {remoteMuted && <Text style={styles.peerNotice}>Peer is muted</Text>}
          {mode === 'client' && !isConnected && (
            <TextInput
              value={ip}
              onChangeText={setIp}
              placeholder="Host IP:port"
              style={styles.input}
            />
          )}
          {!isConnected && <Pressable
            style={styles.primary}
            onPress={async () => {
              Keyboard.dismiss();
              if (mode === 'host') {
                try {
                  if (!LocalSignaling?.startLocalServer)
                    throw new Error('Native signaling unavailable');
                  const details = await LocalSignaling.startLocalServer();
                  setSignalingConnected(true);
                  setStatus(
                    `Room ${details.roomId} • ${details.ip}:${details.port}`,
                  );
                } catch {
                  setStatus('Unable to start server');
                }
              } else {
                const [hostIp, hostPort] = (ip || '').split(':');
                try {
                  if (
                    !hostIp ||
                    !Number(hostPort) ||
                    !LocalSignaling?.connectToHost
                  )
                    throw new Error('Enter a valid Host IP:port');
                  await LocalSignaling.connectToHost(
                    hostIp,
                    Number(hostPort || 0),
                  );
                  setSignalingConnected(true);
                  setStatus('Connected to host');
                } catch {
                  setStatus('Connection failed');
                }
              }
            }}
          >
            <Text style={styles.buttonText}>
              {mode === 'host' ? 'Start local server' : 'Connect to host'}
            </Text>
          </Pressable>}
          {localStream && isConnected && !remoteStream && (
            <Pressable style={styles.primary} onPress={startCall}>
              <Text style={styles.buttonText}>Call peer</Text>
            </Pressable>
          )}
          {!localStream && (
            <Pressable style={styles.secondary} onPress={startPreview}>
              <Text style={styles.secondaryText}>Enable camera & microphone</Text>
            </Pressable>
          )}
          {localStream && (
            <View style={styles.controls}>
              <Pressable style={styles.control} onPress={toggleMute}>
                <Text style={styles.controlText}>
                  {muted ? '🔇 Unmute' : '🎤 Mute'}
                </Text>
              </Pressable>
              <Pressable style={styles.control} onPress={toggleCamera}>
                <Text style={styles.controlText}>
                  {cameraEnabled ? '📹 Camera off' : '📹 Camera on'}
                </Text>
              </Pressable>
            </View>
          )}
          {remoteStream && (
            <Pressable style={styles.endCall} onPress={endCall}>
              <Text style={styles.buttonText}>End call</Text>
            </Pressable>
          )}
          {!remoteStream && (
            <Pressable style={styles.secondary} onPress={leaveSession}>
              <Text style={styles.secondaryText}>Back</Text>
            </Pressable>
          )}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0b1020' },
  scroll: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: 28, paddingBottom: 44 },
  title: { fontSize: 34, fontWeight: '700', color: '#fff', marginBottom: 8 },
  subtitle: { fontSize: 16, color: '#aab3cc', marginBottom: 40 },
  status: { color: '#75e6a5', marginBottom: 20 },
  input: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 15,
    marginBottom: 16,
    fontSize: 16,
  },
  primary: {
    backgroundColor: '#5b6cff',
    padding: 17,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  secondary: {
    borderColor: '#5b6cff',
    borderWidth: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryText: { color: '#b9c0ff', fontSize: 17, fontWeight: '600' },
  preview: {
    width: '100%',
    height: 190,
    backgroundColor: '#000',
    borderRadius: 12,
    marginBottom: 16,
  },
  controls: { flexDirection: 'row', gap: 10, marginTop: 12 },
  control: {
    flex: 1,
    padding: 12,
    backgroundColor: '#283052',
    borderRadius: 10,
    alignItems: 'center',
  },
  controlText: { color: '#fff', fontWeight: '600' },
  endCall: {
    backgroundColor: '#d9485f',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  cameraOff: { alignItems: 'center', justifyContent: 'center' },
  cameraOffText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  peerNotice: { color: '#ffcf66', textAlign: 'center', marginBottom: 8 },
});

export default App;
