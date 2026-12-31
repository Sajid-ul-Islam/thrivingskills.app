import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import type { AuthMode } from '../components/modals/AuthModal';

export type AppModalType =
  | 'subscription'
  | 'notifications'
  | 'assessment'
  | 'corporate'
  | 'search'
  | 'drawer'
  | 'update'
  | 'support'
  | 'cart';

export interface ModalActionsValue {
  openModal: (modal: AppModalType) => void;
  closeModal: () => void;
  setIsSplashVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setAuthInitialMode: React.Dispatch<React.SetStateAction<AuthMode>>;
}

interface ModalContextValue extends ModalActionsValue {
  activeModal: AppModalType | null;
  isModalOpen: (modal: AppModalType) => boolean;
  isSplashVisible: boolean;
  authInitialMode: AuthMode;
}

const defaultModalActions: ModalActionsValue = {
  openModal: () => {},
  closeModal: () => {},
  setIsSplashVisible: () => {},
  setAuthInitialMode: () => {},
};

const defaultModalContext: ModalContextValue = {
  ...defaultModalActions,
  activeModal: null,
  isModalOpen: () => false,
  isSplashVisible: false,
  authInitialMode: 'login',
};

const ModalActionsContext = createContext<ModalActionsValue>(defaultModalActions);
const ModalContext = createContext<ModalContextValue>(defaultModalContext);

export const ModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeModal, setActiveModal] = useState<AppModalType | null>(null);
  const [isSplashVisible, setIsSplashVisible] = useState<boolean>(true);
  const [authInitialMode, setAuthInitialMode] = useState<AuthMode>('login');

  const openModal = useCallback((modal: AppModalType) => {
    setActiveModal(modal);
  }, []);

  const closeModal = useCallback(() => {
    setActiveModal(null);
  }, []);

  const isModalOpen = useCallback((modal: AppModalType) => activeModal === modal, [activeModal]);

  const actionsValue = useMemo<ModalActionsValue>(
    () => ({
      openModal,
      closeModal,
      setIsSplashVisible,
      setAuthInitialMode,
    }),
    [openModal, closeModal]
  );

  const value = useMemo<ModalContextValue>(
    () => ({
      activeModal,
      isModalOpen,
      isSplashVisible,
      authInitialMode,
      ...actionsValue,
    }),
    [activeModal, isModalOpen, isSplashVisible, authInitialMode, actionsValue]
  );

  return (
    <ModalActionsContext.Provider value={actionsValue}>
      <ModalContext.Provider value={value}>{children}</ModalContext.Provider>
    </ModalActionsContext.Provider>
  );
};

export function useModal(): ModalContextValue {
  return useContext(ModalContext);
}

export function useModalActions(): ModalActionsValue {
  return useContext(ModalActionsContext);
}
