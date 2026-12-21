// Shapes of the openSenseMap API answers (https://api.opensensemap.org/boxes/<boxId>).
// Only the fields that the adapter reads are declared.

export type SensorExposure = 'indoor' | 'outdoor' | 'mobile';

export interface Sensor {
    _id: string;
    title: string;
    unit: string;
    sensorType: string;
    icon: string;
    /** Missing or null if the sensor has no measurement (yet) */
    lastMeasurement?: {
        value: string;
        createdAt: string;
    } | null;
}

export interface SenseBox {
    _id: string;
    createdAt: string;
    updatedAt: string;
    name: string;
    exposure: SensorExposure;
    model: string;
    lastMeasurementAt: string;
    sensors: Sensor[];
}
