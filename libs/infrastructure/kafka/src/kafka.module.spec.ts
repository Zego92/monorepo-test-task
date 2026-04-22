import { KafkaModule } from './kafka.module.js';
import { KafkaProducerService } from './kafka-producer.service.js';
import { KafkaNotificationPublisher } from './kafka-notification-publisher.js';

describe('KafkaModule.forRoot', () => {
  const base = { clientId: 'test', brokers: ['localhost:9092'] };

  it('registers KafkaProducerService when withPublisher=true', () => {
    const mod = KafkaModule.forRoot({ ...base, withPublisher: true });
    expect(mod.providers).toContain(KafkaProducerService);
    expect(mod.providers).toContain(KafkaNotificationPublisher);
    expect(mod.exports).toContain(KafkaProducerService);
  });

  it('does NOT register KafkaProducerService when withPublisher is undefined', () => {
    const mod = KafkaModule.forRoot({ ...base });
    expect(mod.providers).not.toContain(KafkaProducerService);
    expect(mod.providers).not.toContain(KafkaNotificationPublisher);
    expect(mod.exports).not.toContain(KafkaProducerService);
  });

  it('does NOT register KafkaProducerService when withPublisher=false', () => {
    const mod = KafkaModule.forRoot({ ...base, withPublisher: false });
    expect(mod.providers).not.toContain(KafkaProducerService);
    expect(mod.providers).not.toContain(KafkaNotificationPublisher);
    expect(mod.exports).not.toContain(KafkaProducerService);
  });
});
