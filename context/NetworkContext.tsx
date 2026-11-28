import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { syncService } from '@/services/syncService';

interface NetworkContextType {
  isOnline: boolean;
  isInternetReachable: boolean | null;
  connectionType: string;
  isSyncing: boolean;
  syncNow: () => Promise<void>;
}

const NetworkContext = createContext<NetworkContextType>({
  isOnline: true,
  isInternetReachable: true,
  connectionType: 'unknown',
  isSyncing: false,
  syncNow: async () => {},
});

export const NetworkProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isInternetReachable, setIsInternetReachable] = useState<boolean | null>(true);
  const [connectionType, setConnectionType] = useState<string>('unknown');
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const performSync = useCallback(async () => {
    setIsSyncing(true);
    try {
      await syncService.synchronize();
    } catch {
      // Sync errors handled internally
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    let previousOnlineStatus = true;

    // 1. Initial network state check
    NetInfo.fetch().then((state: NetInfoState) => {
      const online = state.isConnected === true && state.isInternetReachable !== false;
      setIsOnline(online);
      setIsInternetReachable(state.isInternetReachable);
      setConnectionType(state.type);
      previousOnlineStatus = online;
    });

    // 2. Continuous event listener
    const unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
      const currentOnline = state.isConnected === true && state.isInternetReachable !== false;
      setIsOnline(currentOnline);
      setIsInternetReachable(state.isInternetReachable);
      setConnectionType(state.type);

      // Trigger automatic background synchronization when transitioning from offline to online
      if (!previousOnlineStatus && currentOnline) {
        performSync();
      }
      previousOnlineStatus = currentOnline;
    });

    return () => {
      unsubscribe();
    };
  }, [performSync]);

  return (
    <NetworkContext.Provider
      value={{
        isOnline,
        isInternetReachable,
        connectionType,
        isSyncing,
        syncNow: performSync,
      }}
    >
      {children}
    </NetworkContext.Provider>
  );
};

export const useNetwork = () => useContext(NetworkContext);
