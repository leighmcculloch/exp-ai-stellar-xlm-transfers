#!/usr/bin/env -S deno run --allow-net

/**
 * Stellar XLM Transfer Monitor
 * Monitors XLM transfers to/from a specific address on Stellar testnet using RPC getEvents
 */

import { Address, Contract, scValToNative, xdr } from "npm:@stellar/stellar-sdk@13";

const RPC_URL = "https://soroban-testnet.stellar.org";
const NATIVE_CONTRACT_ID = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const TARGET_ADDRESS = "GA6P6RCLJ5VBGVXYTKRUTQHDM4FVN4PA364WF5ND6SWWIGVBXFYGC2CR";

// Convert transfer topic to base64
const TRANSFER_TOPIC = xdr.ScVal.scvSymbol("transfer").toXDR("base64");

// Convert address to ScVal format for topic filtering
function addressToScVal(address: string): string {
  return Address.fromString(address).toScVal().toXDR("base64");
}

interface GetEventsResponse {
  jsonrpc: string;
  id: number;
  result?: {
    events: Array<{
      type: string;
      ledger: number;
      ledgerClosedAt: string;
      contractId: string;
      id: string;
      pagingToken: string;
      topic: string[];
      value: string;
    }>;
    latestLedger: number;
  };
  error?: {
    code: number;
    message: string;
  };
}

async function getLatestLedger(): Promise<number> {
  const response = await fetch(RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getLatestLedger",
    }),
  });

  const data = await response.json();
  return data.result.sequence;
}

async function getTransferEvents(
  startLedger: number,
  cursor?: string
): Promise<GetEventsResponse> {
  const targetScVal = addressToScVal(TARGET_ADDRESS);

  // Create filters for transfers FROM and TO the target address
  const filters = [
    {
      type: "contract",
      contractIds: [NATIVE_CONTRACT_ID],
      topics: [
        [TRANSFER_TOPIC, targetScVal, "*", "*"], // FROM address = target
        [TRANSFER_TOPIC, "*", targetScVal, "*"], // TO address = target
      ],
    },
  ];

  const params: any = {
    startLedger,
    filters,
    pagination: {
      limit: 100,
    },
  };

  if (cursor) {
    params.pagination.cursor = cursor;
  }

  const response = await fetch(RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getEvents",
      params,
    }),
  });

  return await response.json();
}

function decodeAddress(scValXdr: string): string {
  const scVal = xdr.ScVal.fromXDR(scValXdr, "base64");
  return Address.fromScVal(scVal).toString();
}

function decodeAmount(scValXdr: string): string {
  const scVal = xdr.ScVal.fromXDR(scValXdr, "base64");
  const nativeValue = scValToNative(scVal);
  // The value is a map with an "amount" field
  const stroops = nativeValue.amount || nativeValue;
  return (Number(stroops) / 10_000_000).toFixed(7);
}

async function main() {
  console.log("Monitoring XLM transfers for:", TARGET_ADDRESS);
  console.log("Testnet RPC:", RPC_URL);
  console.log("Waiting for new transfers...");
  console.log("(Press Ctrl+C to stop)\n");

  // Start monitoring from current ledger
  let lastProcessedLedger = await getLatestLedger();
  const seenEventIds = new Set<string>();

  // Poll for new events every 5 seconds
  while (true) {
    try {
      const currentLedger = await getLatestLedger();

      // Only query if there are new ledgers
      if (currentLedger > lastProcessedLedger) {
        const response = await getTransferEvents(lastProcessedLedger + 1);

        if (response.error) {
          console.error("RPC Error:", response.error);
          await new Promise((resolve) => setTimeout(resolve, 5000));
          continue;
        }

        if (response.result && response.result.events.length > 0) {
          for (const event of response.result.events) {
            // Skip if we've already seen this event
            if (seenEventIds.has(event.id)) {
              continue;
            }

            seenEventIds.add(event.id);

            const from = decodeAddress(event.topic[1]);
            const to = decodeAddress(event.topic[2]);
            const amount = decodeAmount(event.value);

            const direction = from === TARGET_ADDRESS ? "SENT" : "RECEIVED";

            console.log(`[${event.ledgerClosedAt}] ${direction}`);
            console.log(`  Amount: ${amount} XLM`);
            console.log(`  From: ${from}`);
            console.log(`  To: ${to}`);
            console.log(`  Ledger: ${event.ledger}`);
            console.log(`  Event ID: ${event.id}`);
            console.log();
          }
        }

        lastProcessedLedger = currentLedger;
      }

      // Wait 5 seconds before checking again
      await new Promise((resolve) => setTimeout(resolve, 1000));
    } catch (error) {
      console.error("Error:", error);
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }
}

if (import.meta.main) {
  main().catch(console.error);
}
