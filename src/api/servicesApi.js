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

