import { useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff, Mic, MicOff, Video, VideoOff } from 'lucide-react';
import Avatar from '../common/Avatar';

const ICE_SERVERS = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

export default function CallModal({
  callState,
  socket,
  onClose,
}) {
  // callState: { direction: 'outgoing' | 'incoming', targetUid, targetName, targetPhoto, callType: 'audio' | 'video', chatId, offer? }
  const [status, setStatus] = useState(
    callState.direction === 'incoming' ? 'Incoming call...' : 'Calling...'
  );
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(callState.callType !== 'video');

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);

  const cleanup = () => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    pcRef.current?.close();
    pcRef.current = null;
  };

  const createPeerConnection = async () => {
    const pc = new window.RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: callState.callType === 'video',
    });
    localStreamRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.ontrack = (ev) => {
      if (remoteVideoRef.current && ev.streams[0]) {
        remoteVideoRef.current.srcObject = ev.streams[0];
      }
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate && socket) {
        socket.emit('call:ice-candidate', {
          targetUid: callState.targetUid,
          candidate: ev.candidate,
        });
      }
    };

    return pc;
  };

  useEffect(() => {
    if (!socket) return;

    const onAnswered = async ({ answer }) => {
      if (pcRef.current) {
        await pcRef.current.setRemoteDescription(new window.RTCSessionDescription(answer));
        setStatus('Connected');
      }
    };

    const onIce = async ({ candidate }) => {
      if (pcRef.current && candidate) {
        await pcRef.current.addIceCandidate(new window.RTCIceCandidate(candidate)).catch(() => {});
      }
    };

    const onRejected = () => {
      setStatus('Call declined');
      setTimeout(() => {
        cleanup();
        onClose();
      }, 1000);
    };

    const onEnded = () => {
      cleanup();
      onClose();
    };

    socket.on('call:answered', onAnswered);
    socket.on('call:ice-candidate', onIce);
    socket.on('call:rejected', onRejected);
    socket.on('call:ended', onEnded);

    if (callState.direction === 'outgoing') {
      createPeerConnection()
        .then(async (pc) => {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('call:offer', {
            targetUid: callState.targetUid,
            chatId: callState.chatId,
            offer,
            callType: callState.callType,
            callerName: callState.callerName,
            callerPhoto: callState.callerPhoto,
          });
        })
        .catch(() => {
          setStatus('Microphone/camera unavailable');
        });
    }

    return () => {
      socket.off('call:answered', onAnswered);
      socket.off('call:ice-candidate', onIce);
      socket.off('call:rejected', onRejected);
      socket.off('call:ended', onEnded);
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAccept = async () => {
    try {
      const pc = await createPeerConnection();
      await pc.setRemoteDescription(new window.RTCSessionDescription(callState.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('call:answer', { targetUid: callState.targetUid, answer });
      setStatus('Connected');
    } catch {
      setStatus('Could not access media devices');
    }
  };

  const handleDeclineOrEnd = () => {
    if (status === 'Incoming call...' && callState.direction === 'incoming') {
      socket?.emit('call:reject', { targetUid: callState.targetUid });
    } else {
      socket?.emit('call:end', { targetUid: callState.targetUid });
    }
    cleanup();
    onClose();
  };

  const toggleMic = () => {
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = micMuted;
    });
    setMicMuted((m) => !m);
  };

  const toggleCam = () => {
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = camOff;
    });
    setCamOff((c) => !c);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="bg-slate-900 text-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-700 flex flex-col items-center">
        {callState.callType === 'video' ? (
          <div className="relative w-full h-64 bg-slate-800 rounded-xl overflow-hidden mb-4">
            <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="w-24 h-28 object-cover rounded-lg absolute bottom-2 right-2 border border-white/30"
            />
          </div>
        ) : (
          <div className="my-6 flex flex-col items-center">
            <Avatar src={callState.targetPhoto} name={callState.targetName} size="lg" />
          </div>
        )}

        <h3 className="text-lg font-semibold">{callState.targetName}</h3>
        <p className="text-sm text-slate-400 mt-1 mb-6">{status}</p>

        <div className="flex items-center gap-4">
          {callState.direction === 'incoming' && status === 'Incoming call...' ? (
            <button
              type="button"
              onClick={handleAccept}
              className="p-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white"
              aria-label="Accept call"
            >
              <Phone className="w-5 h-5" />
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleMic}
                className="p-3.5 rounded-full bg-slate-800 hover:bg-slate-700"
                aria-label="Toggle microphone"
              >
                {micMuted ? <MicOff className="w-5 h-5 text-red-400" /> : <Mic className="w-5 h-5" />}
              </button>
              {callState.callType === 'video' && (
                <button
                  type="button"
                  onClick={toggleCam}
                  className="p-3.5 rounded-full bg-slate-800 hover:bg-slate-700"
                  aria-label="Toggle camera"
                >
                  {camOff ? <VideoOff className="w-5 h-5 text-red-400" /> : <Video className="w-5 h-5" />}
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={handleDeclineOrEnd}
            className="p-4 rounded-full bg-red-600 hover:bg-red-700 text-white"
            aria-label="End call"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
