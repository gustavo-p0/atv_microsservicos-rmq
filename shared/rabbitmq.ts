import "dotenv/config";
import amqp, { Connection, Channel } from "amqplib";

const RABBITMQ_URL = process.env.RABBITMQ_URL || "amqp://localhost:5672";
const EXCHANGE_NAME = "shopping_events";
const EXCHANGE_TYPE = "topic";

let connection: Connection | null = null;
let channel: Channel | null = null;

export async function connectRabbitMQ(): Promise<Channel> {
  if (channel && !channel.connection.connection.readyState) {
    connection = null;
    channel = null;
  }

  if (channel) {
    return channel;
  }

  try {
    connection = await amqp.connect(RABBITMQ_URL);
    channel = await connection.createChannel();

    // Configurar exchange
    await channel.assertExchange(EXCHANGE_NAME, EXCHANGE_TYPE, {
      durable: true,
    });

    console.log(`✅ RabbitMQ conectado: ${RABBITMQ_URL}`);
    console.log(`📨 Exchange '${EXCHANGE_NAME}' configurado`);

    // Tratar desconexão
    connection.on("close", () => {
      console.log("⚠️  Conexão RabbitMQ fechada. Tentando reconectar...");
      connection = null;
      channel = null;
    });

    connection.on("error", (err) => {
      console.error("❌ Erro na conexão RabbitMQ:", err);
    });

    return channel;
  } catch (error) {
    console.error("❌ Erro ao conectar ao RabbitMQ:", error);
    throw error;
  }
}

export async function publishMessage(
  routingKey: string,
  message: any
): Promise<boolean> {
  try {
    const ch = await connectRabbitMQ();
    const messageBuffer = Buffer.from(JSON.stringify(message));

    const published = ch.publish(EXCHANGE_NAME, routingKey, messageBuffer, {
      persistent: true,
      timestamp: Date.now(),
    });

    if (published) {
      console.log(`📤 Mensagem publicada: ${routingKey}`);
      return true;
    } else {
      console.warn(`⚠️  Falha ao publicar mensagem: ${routingKey}`);
      return false;
    }
  } catch (error) {
    console.error("❌ Erro ao publicar mensagem:", error);
    return false;
  }
}

export async function setupQueue(
  queueName: string,
  routingPattern: string
): Promise<Channel> {
  try {
    const ch = await connectRabbitMQ();

    // Criar fila
    await ch.assertQueue(queueName, {
      durable: true,
    });

    // Vincular fila ao exchange
    await ch.bindQueue(queueName, EXCHANGE_NAME, routingPattern);

    console.log(
      `📬 Fila '${queueName}' criada e vinculada a '${routingPattern}'`
    );

    return ch;
  } catch (error) {
    console.error("❌ Erro ao configurar fila:", error);
    throw error;
  }
}

export async function closeConnection(): Promise<void> {
  if (channel) {
    await channel.close();
    channel = null;
  }
  if (connection) {
    await connection.close();
    connection = null;
  }
}

export { EXCHANGE_NAME, EXCHANGE_TYPE };
