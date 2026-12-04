import { browserPopupRedirectResolver, type Auth, type PopupRedirectResolver } from 'firebase/auth';

interface PopupConsumerLike {
  pendingPromise?: { resolve: (value: unknown) => void; reject: (reason?: unknown) => void } | null;
  pollId?: number | null;
  resolve: (cred: unknown) => void;
  reject: (err: unknown) => void;
  onAuthEvent: (event: unknown) => Promise<void> | void;
  onError?: (err: unknown) => void;
  __fotresPatched?: boolean;
}

interface AuthEventManagerLike {
  registerConsumer: (consumer: PopupConsumerLike) => void;
  unregisterConsumer: (consumer: PopupConsumerLike) => void;
}

interface GapiIframeLike {
  send: (
    type: string,
    payload: Record<string, unknown>,
    callback: (result: Array<{ webStorageSupport?: boolean }> | undefined) => void,
    filter: unknown
  ) => void;
}

interface BaseResolverInstance {
  originValidationPromises?: Record<string, Promise<void>>;
  iframes?: Record<string, GapiIframeLike>;
  readonly _shouldInitProactively: boolean;
  _initialize(auth: Auth): Promise<AuthEventManagerLike>;
  _originValidation(auth: Auth): Promise<void>;
  _isIframeWebStorageSupported(auth: Auth, cb: (isSupported: boolean) => void): void;
}

const BasePopupRedirectResolver = browserPopupRedirectResolver as unknown as {
  new (): BaseResolverInstance;
};

const patchedManagers = new WeakSet<object>();

function patchConsumer(consumer: PopupConsumerLike) {
  if (!consumer || consumer.__fotresPatched) {
    return;
  }
  consumer.__fotresPatched = true;

  const origResolve =
    typeof consumer.resolve === 'function' ? consumer.resolve.bind(consumer) : () => {};
  const origReject =
    typeof consumer.reject === 'function' ? consumer.reject.bind(consumer) : () => {};
  const origOnAuthEvent =
    typeof consumer.onAuthEvent === 'function'
      ? consumer.onAuthEvent.bind(consumer)
      : async () => {};

  const clearPollTimer = () => {
    if (consumer.pollId != null) {
      window.clearTimeout(consumer.pollId);
      consumer.pollId = null;
    }
  };

  consumer.resolve = (cred: unknown) => {
    clearPollTimer();
    if (!consumer.pendingPromise) {
      return;
    }
    origResolve(cred);
  };

  consumer.reject = (err: unknown) => {
    clearPollTimer();
    if (!consumer.pendingPromise) {
      return;
    }
    origReject(err);
  };

  consumer.onAuthEvent = async (event: unknown) => {
    if (!consumer.pendingPromise) {
      return;
    }
    // Cancel the popup-closed poll timer as soon as the OAuth event returns
    // so Chrome/COOP window.closed cannot race the async signInWithIdp call.
    clearPollTimer();
    try {
      await origOnAuthEvent(event);
    } catch (err) {
      if (consumer.pendingPromise) {
        consumer.reject(err);
      }
    }
  };
}

class SafePopupRedirectResolverClass extends BasePopupRedirectResolver {
  override get _shouldInitProactively(): boolean {
    try {
      if (typeof window !== 'undefined' && window.self !== window.top) {
        return false;
      }
    } catch {
      return false;
    }
    const baseDesc = Object.getOwnPropertyDescriptor(
      BasePopupRedirectResolver.prototype,
      '_shouldInitProactively'
    );
    return typeof baseDesc?.get === 'function' ? Boolean(baseDesc.get.call(this)) : false;
  }

  override async _initialize(auth: Auth): Promise<AuthEventManagerLike> {
    const manager = await super._initialize(auth);
    if (manager && !patchedManagers.has(manager)) {
      patchedManagers.add(manager);
      const origRegisterConsumer = manager.registerConsumer.bind(manager);
      manager.registerConsumer = (consumer: PopupConsumerLike) => {
        patchConsumer(consumer);
        origRegisterConsumer(consumer);
      };
    }
    return manager;
  }

  override _isIframeWebStorageSupported(auth: Auth, cb: (isSupported: boolean) => void): void {
    const key = (auth as unknown as { _key?: () => string })._key?.();
    const iframe = key ? this.iframes?.[key] : undefined;
    const gapi = (window as unknown as { gapi?: { iframes?: { CROSS_ORIGIN_IFRAMES_FILTER?: unknown } } }).gapi;
    if (!iframe || !gapi?.iframes) {
      cb(true);
      return;
    }
    try {
      iframe.send(
        'webStorageSupport',
        { type: 'webStorageSupport' },
        (result) => {
          const isSupported = result?.[0]?.webStorageSupport;
          cb(isSupported === undefined ? true : !!isSupported);
        },
        gapi.iframes.CROSS_ORIGIN_IFRAMES_FILTER
      );
    } catch {
      cb(true);
    }
  }

  override _originValidation(auth: Auth): Promise<void> {
    return super._originValidation(auth).catch((err: unknown) => {
      const key = (auth as unknown as { _key?: () => string })._key?.();
      if (key && this.originValidationPromises?.[key]) {
        delete this.originValidationPromises[key];
      }
      throw err;
    });
  }
}

export const SafePopupRedirectResolver = SafePopupRedirectResolverClass as unknown as PopupRedirectResolver;
