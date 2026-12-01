import { TransferGateway } from "@gateway/TransferGateway";
import { HttpTransferGateway } from "@adapter/api/service/HttpTransferGateway";

const DEFAULT_API_URL = "http://localhost:3000";

// Composición manual: único lugar que conoce la implementación concreta del puerto.
export function createGateway(): TransferGateway {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? DEFAULT_API_URL;
  return new HttpTransferGateway(baseUrl);
}
