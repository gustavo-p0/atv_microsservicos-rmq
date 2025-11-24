import "dotenv/config";
import amqp, { Channel } from "amqplib";

const RABBITMQ_URL = process.env.RABBITMQ_URL || "amqp://localhost:5672";
const EXCHANGE_NAME = "shopping_events";
const EXCHANGE_TYPE = "topic";

let connection: Awaited<ReturnType<typeof amqp.connect>> | null = null;
let channel: Channel | null = null;

export async function connectRabbitMQ(): Promise<Channel> {
  // Se já temos um channel, retornar
  if (channel && connection) {
    return channel;
  }

  try {
    const newConnection = await amqp.connect(RABBITMQ_URL);
    connection = newConnection;

    const newChannel = await newConnection.createChannel();
    channel = newChannel;

    // Configurar exchange
    await newChannel.assertExchange(EXCHANGE_NAME, EXCHANGE_TYPE, {
      durable: true,
    });

    console.log(`✅ RabbitMQ conectado: ${RABBITMQ_URL}`);
    console.log(`📨 Exchange '${EXCHANGE_NAME}' configurado`);

    // Tratar desconexão
    newConnection.on("close", () => {
      console.log("⚠️  Conexão RabbitMQ fechada. Tentando reconectar...");
      connection = null;
      channel = null;
    });

    newConnection.on("error", (err) => {
      console.error("❌ Erro na conexão RabbitMQ:", err);
    });

    return newChannel;
  } catch (error) {
    console.error("❌ Erro ao conectar ao RabbitMQ:", error);
    connection = null;
    channel = null;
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
  try {
    if (channel) {
      await channel.close();
      channel = null;
    }
  } catch (error) {
    console.error("Erro ao fechar channel:", error);
  }

  try {
    if (connection) {
      // @ts-ignore - close() existe no runtime mas pode não estar nos tipos
      await connection.close();
      connection = null;
    }
  } catch (error) {
    console.error("Erro ao fechar conexão:", error);
  }
}

export { EXCHANGE_NAME, EXCHANGE_TYPE };
