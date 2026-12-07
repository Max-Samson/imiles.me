import type { CloudflareEnv } from '../../../env.d';

export function getAiGatewayAddress(env: CloudflareEnv) {
  return {
    accountId:
      env.CF_AI_GATEWAY_ACCOUNT_TAG ||
      env.CLOUDFLARE_ACCOUNT_ID ||
      '4e43dbdc3855c41ab85cb84837885775',
    gatewayId: env.CF_AI_GATEWAY_ID || 'astra-stack-ai-gateway',
  };
}
