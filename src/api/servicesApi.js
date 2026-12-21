import API from "./api";
import { normalizeList } from "./apiUtils";

export function mapServiceOffering(dto = {}) {
  return {
    id: dto.id ?? dto.Id,
    userId: dto.userId ?? dto.UserId,
    role: dto.role ?? dto.Role,
    title: dto.title ?? dto.Title ?? "",
    description: dto.description ?? dto.Description ?? "",
    category: dto.category ?? dto.Category ?? "",
    domain: dto.domain ?? dto.Domain ?? "",
    basePrice: dto.basePrice ?? dto.BasePrice ?? 0,
    priceUnit: dto.priceUnit ?? dto.PriceUnit ?? "project",
    isActive: dto.isActive ?? dto.IsActive ?? false,
    savedAsDraft: dto.savedAsDraft ?? dto.SavedAsDraft ?? dto.saved_asdraft ?? true,
    createdAt: dto.createdAt ?? dto.CreatedAt,
    updatedAt: dto.updatedAt ?? dto.UpdatedAt,
  };
}

export async function archiveService(id) {
  const response = await API.post(`/services/${id}/archive`);
  return response.data;
}

export async function fetchAdminServices() {
  const response = await API.get("/services/admin");
  return normalizeList(response.data).map((dto) => ({
    id: dto.id ?? dto.Id,
    userId: dto.userId ?? dto.UserId,
    ownerName: dto.ownerName ?? dto.OwnerName ?? "Owner",
    role: dto.role ?? dto.Role ?? "",
    title: dto.title ?? dto.Title ?? "",
    price: dto.price ?? dto.Price ?? dto.basePrice ?? dto.BasePrice ?? 0,
    isActive: dto.isActive ?? dto.IsActive ?? false,
    savedAsDraft: dto.savedAsDraft ?? dto.SavedAsDraft ?? false,
    updatedAt: dto.updatedAt ?? dto.UpdatedAt,
  }));
}
