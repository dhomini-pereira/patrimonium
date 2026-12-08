import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import { getSocketUrl } from "@/services/api";
import { useSession } from "@/store/SessionProvider";

interface RealtimeState {
  version: number;
  connected: boolean;
}

const RealtimeContext = createContext<RealtimeState>({
  version: 0,
  connected: false,
});

export function RealtimeSyncProvider({ children }: React.PropsWithChildren) {
  const { accessToken, familyId } = useSession();
  const [version, setVersion] = useState(0);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!accessToken || !familyId) {
      setConnected(false);
      return;
    }

    const socket = io(getSocketUrl(), {
      auth: { token: accessToken },
      transports: ["websocket", "polling"],
    });
    const onConnected = () => setConnected(true);
    const onDisconnected = () => setConnected(false);
    const onFamilyUpdate = () => setVersion((current) => current + 1);
    const onConnectionError = (error: Error) => {
      setConnected(false);
      console.warn("WebSocket do núcleo familiar indisponível:", error.message);
    };

    socket.on("connect", onConnected);
    socket.on("disconnect", onDisconnected);
    socket.on("connect_error", onConnectionError);
    socket.on("family.updated", onFamilyUpdate);

    return () => {
      socket.disconnect();
    };
  }, [accessToken, familyId]);

  const value = useMemo(() => ({ version, connected }), [version, connected]);
  return (
    <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
  );
}

export function useRealtimeSync(): RealtimeState {
  return useContext(RealtimeContext);
}
