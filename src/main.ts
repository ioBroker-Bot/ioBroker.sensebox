import * as utils from '@iobroker/adapter-core';
import axios from 'axios';

import type { SenseBox } from './lib/types';
import { computeDeviceId, computeSensorId, getStateRole, isObject } from './lib/utils';

class Sensebox extends utils.Adapter {
    private nextQuery: ioBroker.Timeout | null = null;

    public constructor(options: Partial<utils.AdapterOptions> = {}) {
        super({
            ...options,
            name: 'sensebox',
        });
        this.on('ready', () => this.onReady());
        this.on('unload', callback => this.onUnload(callback));
    }

    /**
     * Is called when databases are connected and adapter received configuration.
     */
    private onReady(): void {
        this.nextQuery = this.setTimeout(() => void this.query(), 0) ?? null;
    }

    private async query(): Promise<void> {
        this.nextQuery = null;

        this.log.debug(`Querying ${this.config.boxes.length} boxes...`);
        for (const boxId of this.config.boxes) {
            await this.queryBox(boxId);
        }

        this.nextQuery =
            this.setTimeout(
                () => void this.query(),
                // Change the interval randomly between 85% and 115% of the configured time
                // to avoid hitting the API too regularly
                this.config.queryInterval * (0.85 + 0.3 * Math.random()),
            ) ?? null;
    }

    private async queryBox(boxId: string): Promise<void> {
        const url = `https://api.opensensemap.org/boxes/${boxId}`;
        let box: SenseBox;
        try {
            this.log.debug(`Querying box ${boxId}...`);
            ({ data: box } = await axios.get<SenseBox>(url, {
                timeout: 60000,
                headers: { 'User-Agent': `ioBroker.sensebox ${this.version}` },
            }));
            this.log.debug(`success!`);
        } catch (e) {
            let message = `Error querying box ${boxId}. ${(e as Error).message}`;
            let level: ioBroker.LogLevel = 'error';
            if (axios.isAxiosError(e) && e.response) {
                if (isObject(e.response.data) && typeof e.response.data.message === 'string') {
                    message += `: ${e.response.data.message}`;
                }

                if (e.response.status >= 500) {
                    // This is nothing the user messed up
                    level = 'warn';
                }
            }

            this.log[level](message);
            return;
        }

        // Create an object for each box
        const deviceId = computeDeviceId(this, boxId);
        await this.setObjectNotExistsAsync(deviceId, {
            type: 'device',
            common: {
                name: box.name,
            },
            native: {
                exposure: box.exposure,
                model: box.model,
            },
        });

        for (const sensor of box.sensors) {
            const stateId = computeSensorId(this, boxId, sensor);
            await this.setObjectNotExistsAsync(stateId, {
                type: 'state',
                common: {
                    type: 'number',
                    role: getStateRole(sensor),
                    read: true,
                    write: false,
                    unit: sensor.unit,
                    name: sensor.title,
                },
                native: {
                    id: sensor._id,
                    type: sensor.sensorType,
                },
            });

            if (!sensor.lastMeasurement) {
                this.log.debug(`Sensor "${sensor.title}" (${sensor._id}) of box ${boxId} has no measurement, skipping`);
                continue;
            }

            await this.setState(stateId, {
                val: parseFloat(sensor.lastMeasurement.value),
                ack: true,
                ts: new Date(sensor.lastMeasurement.createdAt).getTime(),
            });
        }
    }

    /**
     * Is called when adapter shuts down - callback has to be called under any circumstances!
     */
    private onUnload(callback: () => void): void {
        try {
            if (this.nextQuery) {
                this.clearTimeout(this.nextQuery);
            }
            this.nextQuery = null;
        } catch {
            // ignore
        }
        callback();
    }
}

if (require.main !== module) {
    // Export the constructor in compact mode
    module.exports = (options: Partial<utils.AdapterOptions> | undefined) => new Sensebox(options);
} else {
    // otherwise start the instance directly
    (() => new Sensebox())();
}
