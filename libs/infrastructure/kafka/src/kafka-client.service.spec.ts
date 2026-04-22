import type { Kafka } from 'kafkajs';
import { KafkaClientService } from './kafka-client.service.js';

describe('KafkaClientService.createProducer', () => {
  it('creates an idempotent producer with maxInFlight=5 and retry config', () => {
    const producerSpy = jest.fn();
    const kafkaStub = { producer: producerSpy } as unknown as Kafka;
    const svc = Object.create(KafkaClientService.prototype) as KafkaClientService;
    (svc as unknown as { kafka: Kafka }).kafka = kafkaStub;

    svc.createProducer();

    expect(producerSpy).toHaveBeenCalledTimes(1);
    expect(producerSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        idempotent: true,
        maxInFlightRequests: 5,
        retry: expect.objectContaining({ retries: expect.any(Number) }),
      }),
    );
  });
});
