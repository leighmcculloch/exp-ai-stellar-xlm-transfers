# Stellar XLM Transfer Monitor

A Deno application that continuously monitors XLM transfers to/from a specific address on Stellar testnet using the RPC `getEvents` method.

This application was built using Claude Sonnet 4.5 in Claude Code. The prompts and history are in [PROMPTS.txt](PROMPTS.txt). The only manual changes I have made otherwise is to change the sleep time from 5000ms to 1000ms and to add this line of text.

## Features

- Continuously monitors for new XLM transfer events in real-time
- Uses Stellar RPC `getEvents` method (not Horizon)
- Filters transfers for a specific Stellar address
- Shows both incoming and outgoing transfers
- Displays transfer amount, counterparty, timestamp, and ledger information
- Deduplicates events to prevent reprinting
- Polls every 5 seconds for new ledgers

## Usage

Run the monitor (it will run continuously until you press Ctrl+C):

```bash
deno task monitor
```

Or run directly:

```bash
deno run --allow-net stellar_transfers.ts
```

The application will:
1. Start monitoring from the current ledger
2. Check for new ledgers every 5 seconds
3. Print only new transfers as they occur
4. Continue running until you stop it with Ctrl+C

## Configuration

Edit `stellar_transfers.ts` to change:

- `TARGET_ADDRESS`: The address to monitor (line 12)
- `RPC_URL`: The Stellar testnet RPC endpoint (line 10)
- Polling interval: Adjust the sleep time (line 170, currently 1000ms)

## Output Format

```
[2025-01-15T12:34:56Z] RECEIVED
  Amount: 100.0000000 XLM
  From: GABC...
  To: GA6P...
  Ledger: 12345
  Event ID: 0001234...
```

## References

- [Stellar RPC getEvents Documentation](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getEvents)
- [Stellar Events Guide](https://developers.stellar.org/docs/learn/fundamentals/stellar-data-structures/events)
- [Token Transfer Processor](https://developers.stellar.org/docs/data/indexers/build-your-own/processors/token-transfer-processor)
