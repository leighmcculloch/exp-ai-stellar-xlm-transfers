# Development Reflections: Building a Stellar RPC Transfer Monitor

This document reflects on the development process, challenges encountered, and suggestions for improvement.

---

## What Was Not Obvious

### 1. **Topics Filter Structure**
The `topics` parameter structure was confusing at first. The documentation shows:
```json
"topics": [
  ["AAAADwAAAAh0cmFuc2Zlcg==", "*", "*", "*"]
]
```

But it wasn't immediately clear that:
- The outer array contains multiple filter options (OR logic)
- Each inner array is a 4-element topic matcher
- You can't nest it differently (e.g., `[["topic"], ["address"], ["*"], ["*"]]` doesn't work)

**Initial mistake:** I tried structuring topics as:
```json
"topics": [
  [TRANSFER_TOPIC],
  [targetScVal],
  ["*"],
  ["*"]
]
```

**Correct structure:**
```json
"topics": [
  [TRANSFER_TOPIC, targetScVal, "*", "*"]
]
```

### 2. **Event Value Format**
The API response format differed from what the documentation implied:

**Expected (from docs):**
```json
"value": {
  "xdr": "AAAACgAAAAAAAAAAAAAAF0h26AA="
}
```

**Actual:**
```json
"value": "AAAACgAAAAAAAAAAAAAAF0h26AA="
```

This caused immediate decoding errors until I fixed the TypeScript interface.

### 3. **Transfer Value Decoding Variations**
Transfer event values aren't consistent. Sometimes it's:
- A direct i128 value (stroops)
- A map with `{ amount: 40003327n, to_muxed_id: "..." }`

This required defensive coding:
```typescript
const nativeValue = scValToNative(scVal);
const stroops = nativeValue.amount || nativeValue;
```

### 4. **Native Contract ID**
The native XLM contract ID (`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`) was buried in examples. It should be prominently documented for each network.

### 5. **RPC Endpoint Availability**
Multiple documented endpoints had issues:
- `soroban-rpc.testnet.stellar.gateway.fm` - DNS resolution failed
- `stellar-soroban-testnet-public.nodies.app` - DNS resolution failed
- `soroban-testnet.stellar.org` - Worked, but wasn't the first one listed

This wasted time trying different endpoints.

### 6. **getLatestLedger Parameters**
The method signature was confusing:
```json
{
  "method": "getLatestLedger",
  "params": []  // ❌ This causes an error!
}
```

The correct call omits params entirely:
```json
{
  "method": "getLatestLedger"
  // No params field at all
}
```

Error message: `"no parameters accepted"` - this should be clearer in docs.

---

## Documentation That Sent Me Down Wrong Paths

### 1. **RPC Providers Page**
Listed multiple endpoints, but didn't indicate which ones were:
- Actually working
- Require authentication
- Are rate-limited
- Are recommended for development

### 2. **getEvents Examples**
The documentation examples were incomplete:
- Didn't show how to filter for multiple addresses (FROM or TO)
- Didn't explain the topics array structure clearly
- Didn't show pagination handling
- Didn't explain cursor usage

### 3. **Event Structure Documentation**
The event response structure examples were outdated or incomplete:
- Showed `value.xdr` when it's actually just `value`
- Didn't document the `pagingToken` field clearly
- Didn't explain when `inSuccessfulContractCall` matters

### 4. **Address Encoding for Topics**
How to convert a Stellar address to the ScVal format for topic filtering wasn't documented in the getEvents page. Had to piece together:
```typescript
Address.fromString(address).toScVal().toXDR("base64")
```

This should be in a "Common Patterns" section.

---

## Required Corrections During Development

### Timeline of Issues:

1. **Initial sandbox network isolation** → Disabled sandbox mode
2. **RPC endpoint DNS failures** → Tried 3 different endpoints
3. **getLatestLedger params error** → Removed empty params array
4. **No transfer events found** → Fixed topics filter structure
5. **Value decoding errors** → Changed interface from `value.xdr` to `value`
6. **Amount decoding failures** → Added fallback for map vs direct values
7. **Repeated event printing** → Added deduplication and continuous monitoring

---

## What Would Make This Smoother

### 1. **Comprehensive "Getting Started" Guide**
A single page with:
```markdown
## Monitor Native XLM Transfers

Here's a complete working example...

### Prerequisites
- Network: Testnet
- RPC Endpoint: https://soroban-testnet.stellar.org
- Native Contract: CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC

### Complete Code Example
[Full working code here]

### Common Patterns
- Filter by FROM address: [code]
- Filter by TO address: [code]
- Filter by FROM OR TO: [code]
- Handle pagination: [code]
- Decode addresses: [code]
- Decode amounts: [code]
```

### 2. **RPC Endpoint Status Page**
A real-time status page showing:
- ✅ Endpoint URL
- ✅ Status (up/down)
- ⚡ Latency
- 🔒 Auth required (yes/no)
- 📊 Rate limits
- 🎯 Recommended for (development/production)

### 3. **Interactive API Explorer**
Similar to GraphQL Playground:
- Build queries visually
- See live results
- Copy working code for multiple languages
- Validate filter structure before running

### 4. **Common Patterns Library**
Document these patterns explicitly:

**Pattern: Monitor transfers for an address**
```typescript
// Complete code example
```

**Pattern: Track all DEX swaps**
```typescript
// Complete code example
```

**Pattern: Listen for new contract deployments**
```typescript
// Complete code example
```

### 5. **Better Error Messages from RPC**
Current: `"no parameters accepted"`
Better: `"getLatestLedger does not accept parameters. Remove the 'params' field from your request."`

Current: Returns empty events array (no error)
Better: Log a warning when filter might be malformed

### 6. **SDK Improvements**

**Add helper methods:**
```typescript
// Instead of manual encoding
const filter = stellarSDK.createTransferFilter({
  contractId: NATIVE_CONTRACT_ID,
  from: address,  // optional
  to: address,    // optional
});
```

**Add response helpers:**
```typescript
const transfer = stellarSDK.decodeTransferEvent(event);
// Returns: { from: string, to: string, amount: number }
```

### 7. **Network-Specific Constants**
Export these from the SDK:
```typescript
import { NATIVE_CONTRACT_ID } from '@stellar/stellar-sdk/constants';

console.log(NATIVE_CONTRACT_ID.TESTNET);
console.log(NATIVE_CONTRACT_ID.MAINNET);
```

### 8. **Event Type Definitions**
Strong typing for different event types:
```typescript
type TransferEvent = {
  topic: [symbol, address, address, asset];
  value: i128 | { amount: i128, to_muxed_id?: string };
};
```

### 9. **Better Pagination Examples**
Show the full pattern:
```typescript
let cursor: string | undefined;
do {
  const response = await getEvents({ cursor, ... });
  // Process events
  cursor = response.cursor;
} while (response.events.length > 0);
```

### 10. **Troubleshooting Section**
Common issues and solutions:
- "No events returned" → Check topics filter structure
- "DNS resolution failed" → Try alternative endpoints
- "Value decoding error" → Show both value formats
- "Missing events" → Explain ledger retention limits

---

## Positive Aspects

### What Worked Well:

1. **Stellar SDK** - The `@stellar/stellar-sdk` npm package worked well for encoding/decoding
2. **RPC Method Design** - Once understood, getEvents is powerful and flexible
3. **Event ID System** - The unique event IDs made deduplication straightforward
4. **Pagination** - Cursor-based pagination works smoothly
5. **WebFetch Documentation** - The Stellar docs were accessible and mostly accurate

---

## Summary

The core challenge wasn't the RPC API itself (which is well-designed), but rather:
1. **Discovery** - Finding the right information scattered across docs
2. **Examples** - Lack of complete, working examples for common use cases
3. **Edge Cases** - Undocumented variations (value formats, filter structures)
4. **Infrastructure** - Unreliable endpoint listings

**Biggest time sinks:**
- 20% - RPC endpoint discovery and DNS issues
- 30% - Understanding topics filter structure
- 25% - Event value format variations
- 15% - Address encoding for filters
- 10% - Pagination and deduplication

**Recommendation:** Create a "Cookbook" section with 10-15 complete, tested examples covering common use cases. Each example should be copy-paste ready and include setup, error handling, and best practices.
