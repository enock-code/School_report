import { createContext, useState, useCallback, useEffect, useRef, useContext } from 'react';
import axios from 'axios';

export const LoadingContext = createContext();

export const LoadingProvider = ({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [loadingMessage, setLoadingMessage] = useState('Loading...');
  const requestCountRef = useRef(0);
  const startupHiddenRef = useRef(false);

  useEffect(() => {
    const requestInterceptor = axios.interceptors.request.use(
      (config) => {
        if (startupHiddenRef.current) {
          requestCountRef.current += 1;
          setIsLoading(true);
          setLoadingMessage('Loading data...');
        }
        return config;
      },
      (error) => {
        if (startupHiddenRef.current) {
          requestCountRef.current = Math.max(0, requestCountRef.current - 1);
          if (requestCountRef.current === 0) setIsLoading(false);
        }
        return Promise.reject(error);
      }
    );

    const responseInterceptor = axios.interceptors.response.use(
      (response) => {
        if (startupHiddenRef.current) {
          requestCountRef.current = Math.max(0, requestCountRef.current - 1);
          if (requestCountRef.current === 0) setIsLoading(false);
        }
        return response;
      },
      (error) => {
        if (startupHiddenRef.current) {
          requestCountRef.current = Math.max(0, requestCountRef.current - 1);
          if (requestCountRef.current === 0) setIsLoading(false);
        }
        return Promise.reject(error);
      }
    );

    return () => {
      axios.interceptors.request.eject(requestInterceptor);
      axios.interceptors.response.eject(responseInterceptor);
    };
  }, []);

  const hideAppStartupLoading = useCallback(() => {
    startupHiddenRef.current = true;
    requestCountRef.current = 0;
    setIsLoading(false);
  }, []);

  const showLoading = useCallback((message = 'Loading...') => {
    if (!startupHiddenRef.current) return;
    requestCountRef.current += 1;
    setIsLoading(true);
    setLoadingMessage(message);
  }, []);

  const hideLoading = useCallback(() => {
    if (!startupHiddenRef.current) return;
    requestCountRef.current = Math.max(0, requestCountRef.current - 1);
    if (requestCountRef.current === 0) setIsLoading(false);
  }, []);

  return (
    <LoadingContext.Provider value={{
      isLoading, loadingMessage, showLoading, hideLoading, hideAppStartupLoading
    }}>
      {children}
    </LoadingContext.Provider>
  );
};

export const useLoading = () => useContext(LoadingContext);
