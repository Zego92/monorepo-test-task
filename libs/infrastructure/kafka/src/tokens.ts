export const KAFKA_OPTIONS = Symbol('KAFKA_OPTIONS');
export const KAFKA_CLIENT = Symbol('KAFKA_CLIENT');

export interface KafkaModuleOptions {
  clientId: string;
  brokers: string[];
  consumerGroup?: string;
  ssl?: boolean;
}
