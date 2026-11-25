// P0 fixture: what the Gateway's POST /n8n/v1/airnode/call returns for AeroDataBox flightStatusOnDate, and so what
// the n8n tool step outputs. ILLUSTRATIVE: the shape of the envelope is the Gateway's real AirnodeCallResult
// (src/services/AirnodeClient.ts); the `data` part is modelled on AeroDataBox's documented fields and MUST be replaced
// by a recorded response in P6 (the one real $0.05 call). Never forwarded to the browser as is (DESIGN §8.1).

export const flightCallResult = {
  listingUrl: 'https://airnodes.api3.org/aerodatabox/',
  operation: 'flightStatusOnDate',
  parameters: { searchBy: 'number', searchParam: 'BA117', dateLocal: '2026-07-07' },
  data: [
    {
      number: 'BA 117',
      status: 'Delayed',
      lastUpdatedUtc: '2026-07-07 13:55Z',
      departure: {
        airport: { iata: 'LHR', name: 'London Heathrow' },
        scheduledTime: { utc: '2026-07-07 13:40Z', local: '2026-07-07 14:40+01:00' },
        revisedTime: { utc: '2026-07-07 14:25Z', local: '2026-07-07 15:25+01:00' },
      },
      arrival: {
        airport: { iata: 'JFK', name: 'New York John F Kennedy' },
        scheduledTime: { utc: '2026-07-07 21:35Z', local: '2026-07-07 17:35-04:00' },
      },
    },
  ],
  attestation: {
    airnode: '0x83FE2E8F24E66520B1902C3507De4F471248f2Ec',
    requestHash: '0x' + '1'.repeat(64),
    timestamp: '1783432920',
    data: '[…exact signed string…]',
    signature: '0x' + '2'.repeat(130),
  },
  verification: { verified: true, signer: '0x83FE2E8F24E66520B1902C3507De4F471248f2Ec', expectedSigner: '0x83FE2E8F24E66520B1902C3507De4F471248f2Ec', requestHashMatches: true },
  payment: { amountUsd: '0.050000', transaction: '0x' + '3'.repeat(64), payer: '0xAgentWalletAddress000000000000000000000001' },
  signedAt: '2026-07-07T14:02:00.000Z',
} as const;
