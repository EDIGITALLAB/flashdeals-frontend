import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { AuthService } from './auth.service';
import { PagedResponse } from '../models/paged-response.model';
import { capitalizeFirstLetter } from '../utils/text-format.util';

export interface BackendBrand {
  brandId: number;
  brandName: string;
  logoUrl?: string | null;
  website?: string | null;
  description?: string | null;
  supportEmail?: string | null;
  supportPhone?: string | null;
  verified?: boolean;
  priority?: number;
  displayOrder?: number;
  status: string;
  deleted?: boolean | null;
}

export interface BrandPayload {
  brandName: string;
  logoUrl?: string | null;
  website?: string | null;
  description?: string | null;
  supportEmail?: string | null;
  supportPhone?: string | null;
  verified?: boolean;
  priority?: number;
  displayOrder?: number;
  status?: string;
  createdBy?: number;
  updatedBy?: number;
}

export interface BackendCategory {
  categoryId: number;
  parentCategoryId: number | null;
  categoryName: string;
  categoryCode: string;
  icon: string | null;
  displayOrder: number | null;
  featured: boolean | null;
  status: 'ACTIVE' | 'INACTIVE' | string;
  deleted: boolean | null;
}

export interface BackendStore {
  storeId: number;
  storeName: string;
  storeCode: string;
  logoUrl?: string | null;
  websiteUrl: string | null;
  description?: string | null;
  storeType?: string;
  countryCode?: string | null;
  city?: string | null;
  state?: string | null;
  supportEmail?: string | null;
  supportPhone?: string | null;
  verified?: boolean;
  priority?: number;
  status: string;
  createdBy?: number | null;
}

export interface StateDealSummary {
  state: string;
  storeCount: number;
  activeDealCount: number;
}

export interface ProductColorOption {
  name: string;
  hex?: string | null;
  imageUrl?: string | null;
  galleryImages?: string[] | null;
  availableSizes?: string[] | null;
}

export interface ProductVariantOption {
  size?: string | null;
  color?: string | null;
  stock?: number | null;
  originalPrice?: number | null;
  price?: number | null;
  sku?: string | null;
  imageUrl?: string | null;
}

export interface BackendProduct {
  productId: number;
  brandId: number;
  categoryId: number;
  productName: string;
  productCode: string;
  shortDescription?: string | null;
  description?: string | null;
  productImage?: string | null;
  specifications?: Record<string, any> | null;
  availableSizes?: string[] | null;
  availableColors?: ProductColorOption[] | null;
  variants?: ProductVariantOption[] | null;
  galleryImages?: string[] | null;
  status: string;
  createdBy?: number | null;
}

export interface BackendDeal {
  dealId: number;
  productId: number;
  storeId: number;
  dealTitle: string;
  dealDescription: string | null;
  dealImageUrl: string | null;
  currencyCode: string | null;
  originalPrice: number;
  discountedPrice: number;
  discountPercentage: number | null;
  couponCode: string | null;
  couponDescription: string | null;
  additionalOffer: string | null;
  dealUrl: string;
  startDate: string;
  endDate: string | null;
  featured: boolean | null;
  dealStatus: 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'PAUSED' | 'EXPIRED' | 'CANCELLED';
  impressionsCount?: number;
  clicksCount?: number;
  conversionsCount?: number;
  createdBy?: number | null;
  createdDate: string | null;
  deleted: boolean | null;
}

export interface DealBulkRowResult {
  rowNumber: number;
  dealTitle: string;
  status: 'SUCCESS' | 'FAILED';
  dealId: number | null;
  message: string;
}

export interface DealBulkUploadResponse {
  totalRows: number;
  successCount: number;
  failedCount: number;
  results: DealBulkRowResult[];
}

export interface CreateDealPayload {
  productId: number;
  storeId: number;
  dealTitle: string;
  dealDescription?: string;
  dealImageUrl?: string;
  currencyCode?: string;
  originalPrice: number;
  discountedPrice: number;
  couponCode?: string;
  couponDescription?: string;
  additionalOffer?: string;
  dealUrl: string;
  affiliateUrl?: string;
  startDate: string;
  endDate?: string | null;
  earlyAccess?: boolean;
  featured?: boolean;
  displayOrder?: number;
  dealStatus?: 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'PAUSED' | 'EXPIRED' | 'CANCELLED';
  createdBy?: number;
}

@Injectable({
  providedIn: 'root',
})
export class DealService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private readonly apiBase = '/api/v1';

  private authHeaders(): HttpHeaders {
    return new HttpHeaders();
  }

  private buildParams(query: Record<string, string | number | boolean | Array<string | number> | null | undefined>): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (Array.isArray(value)) {
        if (value.length > 0) {
          params = params.set(key, value.join(','));
        }
      } else if (value !== undefined && value !== null && `${value}` !== '') {
        params = params.set(key, `${value}`);
      }
    }
    return params;
  }

  private normalizeBrand(brand: BackendBrand): BackendBrand {
    return { ...brand, brandName: capitalizeFirstLetter(brand.brandName) };
  }

  private normalizeCategory(category: BackendCategory): BackendCategory {
    return { ...category, categoryName: capitalizeFirstLetter(category.categoryName) };
  }

  getBrands(): Observable<BackendBrand[]> {
    return this.http
      .get<BackendBrand[]>(`${this.apiBase}/brands?size=100`)
      .pipe(map((list) => (list || []).map((b) => this.normalizeBrand(b))));
  }

  getBrandsPaged(params?: {
    page?: number;
    size?: number;
    sort?: string;
    search?: string;
    status?: string;
  }): Observable<PagedResponse<BackendBrand>> {
    return this.http
      .get<PagedResponse<BackendBrand>>(`${this.apiBase}/brands/paged`, {
        params: this.buildParams({
          page: params?.page ?? 0,
          size: params?.size ?? 10,
          sort: params?.sort,
          search: params?.search?.trim(),
          status: params?.status,
        }),
      })
      .pipe(
        map((res) => ({
          ...res,
          content: (res.content || []).map((b) => this.normalizeBrand(b)),
        }))
      );
  }

  createBrand(
    brandName: string,
    createdBy?: number,
    options?: Partial<BrandPayload>
  ): Observable<BackendBrand> {
    const formattedName = capitalizeFirstLetter(brandName);
    return this.http
      .post<BackendBrand>(
        `${this.apiBase}/brands`,
        {
          brandName: formattedName,
          logoUrl: options?.logoUrl || undefined,
          website: options?.website || undefined,
          description: options?.description || undefined,
          supportEmail: options?.supportEmail || undefined,
          supportPhone: options?.supportPhone || undefined,
          verified: options?.verified,
          priority: options?.priority,
          displayOrder: options?.displayOrder,
          status: options?.status || 'ACTIVE',
          createdBy,
        },
        { headers: this.authHeaders() }
      )
      .pipe(map((b) => this.normalizeBrand(b)));
  }

  updateBrand(brandId: number, payload: Partial<BrandPayload>): Observable<BackendBrand> {
    const normalizedPayload =
      payload.brandName !== undefined
        ? { ...payload, brandName: capitalizeFirstLetter(payload.brandName) }
        : payload;
    return this.http
      .put<BackendBrand>(`${this.apiBase}/brands/${brandId}`, normalizedPayload, {
        headers: this.authHeaders(),
      })
      .pipe(map((b) => this.normalizeBrand(b)));
  }

  updateBrandStatus(brandId: number, status: string, updatedBy?: number): Observable<BackendBrand> {
    return this.http
      .patch<BackendBrand>(
        `${this.apiBase}/brands/${brandId}/status`,
        { status, updatedBy },
        { headers: this.authHeaders() }
      )
      .pipe(map((b) => this.normalizeBrand(b)));
  }

  deleteBrand(brandId: number, updatedBy?: number): Observable<void> {
    const query = updatedBy ? `?updatedBy=${updatedBy}` : '';
    return this.http.delete<void>(`${this.apiBase}/brands/${brandId}${query}`, {
      headers: this.authHeaders(),
    });
  }

  getCategories(): Observable<BackendCategory[]> {
    return this.http
      .get<BackendCategory[]>(`${this.apiBase}/categories?size=100`)
      .pipe(map((list) => (list || []).map((c) => this.normalizeCategory(c))));
  }

  getCategoriesPaged(params?: {
    page?: number;
    size?: number;
    sort?: string;
    search?: string;
    status?: string;
  }): Observable<PagedResponse<BackendCategory>> {
    return this.http
      .get<PagedResponse<BackendCategory>>(`${this.apiBase}/categories/paged`, {
        params: this.buildParams({
          page: params?.page ?? 0,
          size: params?.size ?? 10,
          sort: params?.sort,
          search: params?.search?.trim(),
          status: params?.status,
        }),
      })
      .pipe(
        map((res) => ({
          ...res,
          content: (res.content || []).map((c) => this.normalizeCategory(c)),
        }))
      );
  }

  createCategory(
    categoryName: string,
    createdBy?: number,
    options?: { parentCategoryId?: number | null; icon?: string; displayOrder?: number }
  ): Observable<BackendCategory> {
    const formattedName = capitalizeFirstLetter(categoryName);
    const categoryCode =
      formattedName
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 80) +
      '_' +
      Date.now().toString().slice(-4);

    return this.http
      .post<BackendCategory>(
        `${this.apiBase}/categories`,
        {
          categoryName: formattedName,
          categoryCode,
          parentCategoryId: options?.parentCategoryId ?? null,
          icon: options?.icon || null,
          displayOrder: options?.displayOrder ?? 0,
          status: 'ACTIVE',
          createdBy,
        },
        { headers: this.authHeaders() }
      )
      .pipe(map((c) => this.normalizeCategory(c)));
  }

  updateCategory(
    categoryId: number,
    payload: {
      categoryName?: string;
      parentCategoryId?: number | null;
      icon?: string | null;
      displayOrder?: number;
      status?: string;
      updatedBy?: number;
    }
  ): Observable<BackendCategory> {
    const normalizedPayload =
      payload.categoryName !== undefined
        ? { ...payload, categoryName: capitalizeFirstLetter(payload.categoryName) }
        : payload;
    return this.http
      .put<BackendCategory>(`${this.apiBase}/categories/${categoryId}`, normalizedPayload, {
        headers: this.authHeaders(),
      })
      .pipe(map((c) => this.normalizeCategory(c)));
  }

  deleteCategory(categoryId: number, updatedBy?: number): Observable<void> {
    const query = updatedBy ? `?updatedBy=${updatedBy}` : '';
    return this.http.delete<void>(`${this.apiBase}/categories/${categoryId}${query}`, {
      headers: this.authHeaders(),
    });
  }

  getStores(): Observable<BackendStore[]> {
    return this.http.get<BackendStore[]>(`${this.apiBase}/stores?size=100`);
  }

  getStoresPaged(params?: {
    page?: number;
    size?: number;
    sort?: string;
    search?: string;
    status?: string;
    type?: string;
    state?: string;
    city?: string;
  }): Observable<PagedResponse<BackendStore>> {
    return this.http.get<PagedResponse<BackendStore>>(`${this.apiBase}/stores/paged`, {
      params: this.buildParams({
        page: params?.page ?? 0,
        size: params?.size ?? 10,
        sort: params?.sort,
        search: params?.search?.trim(),
        status: params?.status,
        type: params?.type,
        state: params?.state?.trim(),
        city: params?.city?.trim(),
      }),
    });
  }

  getAvailableStoreStates(): Observable<StateDealSummary[]> {
    return this.http.get<StateDealSummary[]>(`${this.apiBase}/stores/states`);
  }

  getMyStores(): Observable<BackendStore[]> {
    return this.http.get<BackendStore[]>(`${this.apiBase}/stores/my?size=100`, {
      headers: this.authHeaders(),
    });
  }

  getStoreById(storeId: number): Observable<BackendStore> {
    return this.http.get<BackendStore>(`${this.apiBase}/stores/${storeId}`);
  }

  createStore(
    storeName: string,
    websiteUrl?: string,
    createdBy?: number
  ): Observable<BackendStore> {
    const storeCode =
      storeName
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 80) +
      '_' +
      Date.now().toString().slice(-4);

    return this.http.post<BackendStore>(
      `${this.apiBase}/stores`,
      {
        storeName: storeName.trim(),
        storeCode,
        websiteUrl: websiteUrl?.trim() || undefined,
        storeType: 'RETAILER',
        countryCode: 'IN',
        defaultCurrency: 'INR',
        status: 'ACTIVE',
        createdBy,
      },
      { headers: this.authHeaders() }
    );
  }

  getProducts(): Observable<BackendProduct[]> {
    return this.http.get<BackendProduct[]>(`${this.apiBase}/products?size=100`);
  }

  getProductById(productId: number): Observable<BackendProduct> {
    return this.http.get<BackendProduct>(`${this.apiBase}/products/${productId}`);
  }

  getMyProducts(): Observable<BackendProduct[]> {
    return this.http.get<BackendProduct[]>(`${this.apiBase}/products/my?size=100`, {
      headers: this.authHeaders(),
    });
  }

  createProduct(payload: {
    brandId: number;
    categoryId: number;
    productName: string;
    productCode: string;
    shortDescription?: string;
    description?: string;
    productImage?: string;
    specifications?: Record<string, any>;
    availableSizes?: string[];
    availableColors?: ProductColorOption[];
    variants?: ProductVariantOption[];
    galleryImages?: string[];
    status?: string;
    createdBy?: number;
  }): Observable<BackendProduct> {
    return this.http.post<BackendProduct>(`${this.apiBase}/products`, payload, {
      headers: this.authHeaders(),
    });
  }

  updateProduct(
    productId: number,
    payload: {
      brandId?: number;
      categoryId?: number;
      productName?: string;
      shortDescription?: string;
      description?: string;
      productImage?: string;
      specifications?: Record<string, any>;
      availableSizes?: string[];
      availableColors?: ProductColorOption[];
      variants?: ProductVariantOption[];
      galleryImages?: string[];
      status?: string;
      updatedBy?: number;
    }
  ): Observable<BackendProduct> {
    return this.http.put<BackendProduct>(`${this.apiBase}/products/${productId}`, payload, {
      headers: this.authHeaders(),
    });
  }

  createDeal(payload: CreateDealPayload): Observable<BackendDeal> {
    return this.http.post<BackendDeal>(`${this.apiBase}/deals`, payload, {
      headers: this.authHeaders(),
    });
  }

  getAllDeals(size: number = 100): Observable<BackendDeal[]> {
    return this.http.get<BackendDeal[]>(`${this.apiBase}/deals?size=${size}`);
  }

  getDealsPaged(params?: {
    page?: number;
    size?: number;
    sort?: string;
    search?: string;
    productId?: number;
    storeId?: number;
    brandId?: number;
    categoryId?: number;
    brandIds?: number[];
    categoryIds?: number[];
    minPrice?: number | null;
    maxPrice?: number | null;
    minDiscount?: number | null;
    featuredOnly?: boolean;
    verifiedBrandOnly?: boolean;
    dealStatus?: string;
    state?: string;
    city?: string;
    sellerUserId?: number;
  }): Observable<PagedResponse<BackendDeal>> {
    return this.http.get<PagedResponse<BackendDeal>>(`${this.apiBase}/deals/paged`, {
      params: this.buildParams({
        page: params?.page ?? 0,
        size: params?.size ?? 10,
        sort: params?.sort,
        search: params?.search?.trim(),
        productId: params?.productId,
        storeId: params?.storeId,
        brandId: params?.brandId,
        categoryId: params?.categoryId,
        brandIds: params?.brandIds,
        categoryIds: params?.categoryIds,
        minPrice: params?.minPrice ?? undefined,
        maxPrice: params?.maxPrice ?? undefined,
        minDiscount: params?.minDiscount ?? undefined,
        featuredOnly: params?.featuredOnly || undefined,
        verifiedBrandOnly: params?.verifiedBrandOnly || undefined,
        dealStatus: params?.dealStatus,
        state: params?.state?.trim(),
        city: params?.city?.trim(),
        sellerUserId: params?.sellerUserId,
      }),
    });
  }

  getMyDeals(size: number = 100): Observable<BackendDeal[]> {
    return this.http.get<BackendDeal[]>(`${this.apiBase}/deals/my?size=${size}&sort=dealId,desc`, {
      headers: this.authHeaders(),
    });
  }

  getMyDealsPaged(params?: {
    page?: number;
    size?: number;
    sort?: string;
    search?: string;
    productId?: number;
    storeId?: number;
    brandId?: number;
    categoryId?: number;
    dealStatus?: string;
    sellerUserId?: number | null;
    platformOnly?: boolean;
    date?: string;
  }): Observable<PagedResponse<BackendDeal>> {
    return this.http.get<PagedResponse<BackendDeal>>(`${this.apiBase}/deals/my/paged`, {
      headers: this.authHeaders(),
      params: this.buildParams({
        page: params?.page ?? 0,
        size: params?.size ?? 10,
        sort: params?.sort,
        search: params?.search?.trim(),
        productId: params?.productId,
        storeId: params?.storeId,
        brandId: params?.brandId,
        categoryId: params?.categoryId,
        dealStatus: params?.dealStatus,
        sellerUserId: params?.sellerUserId ?? undefined,
        platformOnly: params?.platformOnly,
        date: params?.date,
      }),
    });
  }

  getDealById(dealId: number): Observable<BackendDeal> {
    return this.http.get<BackendDeal>(`${this.apiBase}/deals/${dealId}`);
  }

  getMyDealById(dealId: number): Observable<BackendDeal> {
    return this.http.get<BackendDeal>(`${this.apiBase}/deals/my/${dealId}`, {
      headers: this.authHeaders(),
    });
  }

  exportDealsExcel(options?: { dealId?: number; sample?: boolean }): Observable<Blob> {
    return this.http.get(`${this.apiBase}/deals/my/export-excel`, {
      headers: this.authHeaders(),
      params: this.buildParams({
        dealId: options?.dealId,
        sample: options?.sample ? 'true' : undefined,
      }),
      responseType: 'blob',
    });
  }

  bulkUploadDealsExcel(file: File): Observable<DealBulkUploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<DealBulkUploadResponse>(
      `${this.apiBase}/deals/my/bulk-upload`,
      formData,
      { headers: this.authHeaders() }
    );
  }

  updateDeal(
    dealId: number,
    payload: Partial<CreateDealPayload> & { clearEndDate?: boolean; updatedBy?: number }
  ): Observable<BackendDeal> {
    return this.http.put<BackendDeal>(`${this.apiBase}/deals/${dealId}`, payload, {
      headers: this.authHeaders(),
    });
  }

  updateDealStatus(
    dealId: number,
    dealStatus: BackendDeal['dealStatus'],
    updatedBy?: number
  ): Observable<BackendDeal> {
    return this.http.patch<BackendDeal>(
      `${this.apiBase}/deals/${dealId}/status`,
      { dealStatus, updatedBy },
      { headers: this.authHeaders() }
    );
  }

  deleteDeal(dealId: number, updatedBy?: number): Observable<void> {
    const query = updatedBy ? `?updatedBy=${updatedBy}` : '';
    return this.http.delete<void>(`${this.apiBase}/deals/${dealId}${query}`, {
      headers: this.authHeaders(),
    });
  }

  uploadImage(file: File): Observable<{ url: string; fileName: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ url: string; fileName: string }>(
      `${this.apiBase}/files/upload`,
      formData,
      { headers: this.authHeaders() }
    );
  }

  recordDealView(dealId: number): Observable<void> {
    return this.http.post<void>(`${this.apiBase}/deals/${dealId}/view`, {});
  }

  recordDealClick(dealId: number): Observable<void> {
    return this.http.post<void>(`${this.apiBase}/deals/${dealId}/click`, {});
  }
}
