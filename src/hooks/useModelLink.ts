import { useCallback, useEffect, useState } from 'react';
import {
  connectModel,
  disconnectModel,
  getLinkState,
  subscribeLink,
} from '@/services/modelLink';
import type { LinkState } from '@/services/modelLink';

export function useModelLink() {
  const [state, setState] = useState<LinkState>(getLinkState);

  useEffect(() => subscribeLink(setState), []);

  const connect = useCallback(() => {
    void connectModel();
  }, []);

  /** Lists every BLE device in range, for working out why nothing matched. */
  const scanAll = useCallback(() => {
    void connectModel({ acceptAll: true });
  }, []);

  const disconnect = useCallback(() => disconnectModel(), []);

  return { ...state, connect, scanAll, disconnect };
}
