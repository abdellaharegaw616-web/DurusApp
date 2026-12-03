import React, { createContext, useContext, useEffect, useState } from 'react';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { downloadQueueService } from '@/services/downloadQueueService';

interface NetworkContextType {
  isOnline: boolean;
  isWifi: boolean;
  isInternetReachable: boolean | null;
  connectionType: string;
}

const NetworkContext = createContext<NetworkContextType>({
  isOnline: true,
  isWifi: false,
  isInternetReachable: true,
  connectionType: 'unknown',
});

export const NetworkProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [isWifi, setIsWifi] = useState<boolean>(false);
  const [isInternetReachable, setIsInternetReachable] = useState<boolean | null>(true);
  const [connectionType, setConnectionType] = useState<string>('unknown');

  const applyNetState = (state: NetInfoState) => {
    const online = state.isConnected === true && state.isInternetReachable !== false;
    const wifi = online && (state.type === 'wifi' || state.type === 'ethernet');
    setIsOnline(online);
    setIsWifi(wifi);
    setIsInternetReachable(state.isInternetReachable);
    setConnectionType(state.type);
    downloadQueueService.handleNetworkStateChange({ isOnline: online, isWifi: wifi }).catch(() => {});
  };

  useEffect(() => {
    NetInfo.fetch().then(applyNetState);
    const unsubscribe = NetInfo.addEventListener(applyNetState);
    return () => {
      unsubscribe();
    };
  }, []);

  return (
    <NetworkContext.Provider
      value={{
        isOnline,
        isWifi,
        isInternetReachable,
        connectionType,
      }}
    >
      {children}
    </NetworkContext.Provider>
  );
};

export const useNetwork = () => useContext(NetworkContext);
