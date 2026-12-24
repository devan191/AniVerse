"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};
/**
 * False until this page's code runs. A form sent before that is handled by the
 * browser itself, which would write a password into the address. So forms that
 * ask for one keep their button switched off until then.
 */
export const useReady = () => useSyncExternalStore(never, () => true, () => false);
