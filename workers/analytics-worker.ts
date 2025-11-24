import "dotenv/config";
import { setupQueue, closeConnection } from "../shared/rabbitmq";

const QUEUE_NAME = "analytics_queue";
const ROUTING_PATTERN = "list.checkout.#";

interface CheckoutMessage {
  listId: string;
  userId: string;
  userEmail: string;
  totalAmount: number;
  itemsCount: number;
  timestamp: string;
}

async function startAnalyticsWorker() {
  try {
    console.log("🚀 Iniciando Analytics Worker...");

    const channel = await setupQueue(QUEUE_NAME, ROUTING_PATTERN);

    // Configurar consumo de mensagens
    await channel.consume(
      QUEUE_NAME,
      (msg) => {
        if (msg) {
          try {
            const message: CheckoutMessage = JSON.parse(msg.content.toString());

            // Calcular e logar analytics com mais detalhes
            const total = message.totalAmount.toFixed(2);
            console.log("\n" + "=".repeat(50));
            console.log("📊 NOVA MENSAGEM RECEBIDA - Analytics Worker");
            console.log("=".repeat(50));
            console.log(`📋 Lista ID: ${message.listId}`);
            console.log(`👤 User ID: ${message.userId}`);
            console.log(`💰 Valor Total: R$ ${total}`);
            console.log(`🛒 Quantidade de Itens: ${message.itemsCount}`);
            console.log(
              `⏰ Timestamp: ${new Date(message.timestamp).toLocaleString(
                "pt-BR"
              )}`
            );
            console.log("=".repeat(50) + "\n");

            // Fazer ACK da mensagem
            channel.ack(msg);
          } catch (error) {
            console.error("❌ Erro ao processar mensagem:", error);
            // Rejeitar mensagem e não reenviar
            channel.nack(msg, false, false);
          }
        }
      },
      {
        noAck: false,
      }
    );

    console.log(
      `✅ Analytics Worker pronto. Escutando fila '${QUEUE_NAME}' com pattern '${ROUTING_PATTERN}'`
    );
    console.log("⏳ Aguardando mensagens...\n");
  } catch (error) {
    console.error("❌ Erro ao iniciar Analytics Worker:", error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on("SIGTERM", async () => {
  console.log("\n🛑 Encerrando Analytics Worker...");
  await closeConnection();
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("\n🛑 Encerrando Analytics Worker...");
  await closeConnection();
  process.exit(0);
});

// Iniciar worker
startAnalyticsWorker();
