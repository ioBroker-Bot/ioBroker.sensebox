// Augments the globally declared ioBroker types with everything this adapter adds.
// Keep in sync with `native` in io-package.json and with admin/jsonConfig.json.
declare global {
    namespace ioBroker {
        interface AdapterConfig {
            /** Query interval in milliseconds (the old HTML dialog showed it in seconds) */
            queryInterval: number;
            /** IDs of the senseBoxes on openSenseMap.org */
            boxes: string[];
        }
    }
}

// this is required so the above AdapterConfig is found by TypeScript / type checking
export {};
