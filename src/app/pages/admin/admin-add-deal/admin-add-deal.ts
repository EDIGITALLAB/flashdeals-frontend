import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { SkeletonLoaderComponent } from '../../../components/skeleton-loader/skeleton-loader';
import { ToastService } from '../../../services/toast.service';
import { CategoryVariantProfile, getCategoryVariantProfile } from '../../../utils/category-variants.util';
import { capitalizeFirstLetter, formatCapitalizedInputEvent } from '../../../utils/text-format.util';
import {
  BackendBrand,
  BackendCategory,
  BackendProduct,
  BackendStore,
  DealService,
  ProductColorOption,
  ProductVariantOption,
} from '../../../services/deal.service';

@Component({
  selector: 'app-admin-add-deal',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, SkeletonLoaderComponent],
  templateUrl: './admin-add-deal.html',
  styleUrl: './admin-add-deal.css'
})
export class AdminAddDeal implements OnInit {
  currentStep: number = 1;
  showSuccessModal: boolean = false;
  showAddBrandModal: boolean = false;
  showAddCategoryModal: boolean = false;
  showAddSourceModal: boolean = false;
  newBrandName: string = '';
  newCategoryName: string = '';
  newSourceName: string = '';
  newSourceWebsite: string = '';

  isLoading: boolean = true;
  isPublishing: boolean = false;
  isUploadingImage: boolean = false;
  uploadingColorIndex: number | null = null;
  editingDealId: number | null = null;
  editingProductId: number | null = null;

  get isEditMode(): boolean {
    return this.editingDealId !== null;
  }

  // Backend reference lists
  backendBrands: BackendBrand[] = [];
  backendCategories: BackendCategory[] = [];
  backendStores: BackendStore[] = [];
  backendProducts: BackendProduct[] = [];

  // Form Model
  dealTitle: string = '';
  brand: string = '';
  shortDescription: string = '';
  category: string = '';
  fullDescription: string = '';
  dealSource: string = '';
  dealType: string = 'Flash Sale'; // Flash Sale, Coupon, Deal of the Day, Exclusive
  status: string = 'Active';

  // Brands list & Categories list (populated from backend)
  brands: string[] = [];
  categories: string[] = [];
  sources: string[] = [];

  // Step 2: Images & Tags
  images: string[] = [];
  mainImageIndex: number = 0;
  uploadedFileName: string = '';

  tags: string[] = [];
  newTagInput: string = '';

  highlights: string[] = [];
  newHighlightInput: string = '';

  // Product Variants: Sizes & Colours (driven dynamically by selected Category)
  showOptionBuilder: boolean = false;
  selectedSizes: string[] = [];
  newSizeInput: string = '';

  selectedColors: ProductColorOption[] = [];
  newColorName: string = '';
  newColorHex: string = '#111827';
  newColorImageUrl: string = '';
  colorSizeDrafts: { [colorKey: string]: string } = {};

  variants: ProductVariantOption[] = [];
  showVariantMatrix: boolean = false;

  get variantProfile(): CategoryVariantProfile {
    return getCategoryVariantProfile(this.category);
  }

  onCategoryChanged(): void {
    this.showOptionBuilder = this.selectedSizes.length > 0 || this.variantProfile.defaultExpanded;
  }

  // Step 3: Pricing & Schedule
  originalPrice: number | null = null;
  discountedPrice: number | null = null;
  couponCode: string = '';
  maxQuantity: number | string = '';
  stockStatus: string = 'In Stock';
  startDate: string = '';
  endDate: string = '';
  noExpiry: boolean = false;
  minStartDate: string = '';
  private initialStartDate: string = '';
  private initialEditStartDate: string = '';
  private scheduleMinTimestampMs: number = 0;
  visibility: string = 'Publish Immediately';

  // Navigation menu state
  activeNav: string = 'Add New Deal';

  constructor(
    private dealService: DealService,
    public authService: AuthService,
    private route: ActivatedRoute,
    private router: Router,
    private toast: ToastService,
    private cdr: ChangeDetectorRef
  ) {}

  get isAdmin(): boolean {
    return this.authService.isAdmin();
  }

  ngOnInit(): void {
    this.initDefaultScheduleDates();

    const dealIdParam =
      this.route.snapshot.paramMap.get('dealId') ||
      this.route.snapshot.queryParamMap.get('dealId');
    if (dealIdParam && !isNaN(Number(dealIdParam))) {
      this.editingDealId = Number(dealIdParam);
    }

    this.loadReferenceData();
  }

  private toDatetimeLocal(d: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  private initDefaultScheduleDates(): void {
    const now = new Date();
    now.setSeconds(0, 0);
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    this.minStartDate = this.toDatetimeLocal(now);
    this.scheduleMinTimestampMs = now.getTime();
    this.startDate = this.minStartDate;
    this.initialStartDate = this.minStartDate;
    this.endDate = this.toDatetimeLocal(nextWeek);
  }

  private refreshScheduleBounds(): void {
    const now = new Date();
    now.setSeconds(0, 0);
    const freshMin = this.toDatetimeLocal(now);
    this.minStartDate = freshMin;
    this.scheduleMinTimestampMs = now.getTime();

    if (!this.isEditMode && (!this.startDate || this.startDate === this.initialStartDate)) {
      this.startDate = freshMin;
      this.initialStartDate = freshMin;
      const startMs = now.getTime();
      const endMs = this.endDate ? new Date(this.endDate).getTime() : NaN;
      if (isNaN(endMs) || endMs <= startMs) {
        this.endDate = this.toDatetimeLocal(new Date(startMs + 7 * 24 * 60 * 60 * 1000));
      }
    }
  }

  get minEndDate(): string {
    if (!this.startDate) return this.minStartDate;
    const minMs = this.minStartDate ? new Date(this.minStartDate).getTime() : 0;
    const startMs = new Date(this.startDate).getTime();
    if (!isNaN(startMs) && startMs > minMs) {
      return this.startDate;
    }
    return this.minStartDate;
  }

  onStartDateChanged(): void {
    if (!this.startDate) return;
    const parsedStart = new Date(this.startDate).getTime();
    const minMs = this.minStartDate ? new Date(this.minStartDate).getTime() : Date.now();
    if (isNaN(parsedStart)) return;

    if (parsedStart < minMs) {
      this.startDate = this.minStartDate;
      this.toast.error('Previous date or past time cannot be selected for Start Date & Time.');
    }

    const effectiveStartMs = new Date(this.startDate).getTime();
    const parsedEnd = this.endDate ? new Date(this.endDate).getTime() : NaN;
    if (isNaN(parsedEnd) || parsedEnd <= effectiveStartMs) {
      this.endDate = this.toDatetimeLocal(new Date(effectiveStartMs + 7 * 24 * 60 * 60 * 1000));
    }
  }

  onNoExpiryToggled(enabled: boolean): void {
    this.noExpiry = enabled;
    if (!enabled && !this.endDate) {
      const baseMs = this.startDate ? new Date(this.startDate).getTime() : Date.now();
      const validBase = isNaN(baseMs) ? Date.now() : baseMs;
      this.endDate = this.toDatetimeLocal(new Date(validBase + 7 * 24 * 60 * 60 * 1000));
    }
  }

  onEndDateChanged(): void {
    if (!this.endDate) return;
    const parsedEnd = new Date(this.endDate).getTime();
    const minEndMs = this.minEndDate ? new Date(this.minEndDate).getTime() : Date.now();
    if (isNaN(parsedEnd)) return;

    if (parsedEnd < minEndMs) {
      this.endDate = this.toDatetimeLocal(new Date(minEndMs + 60 * 60 * 1000));
      this.toast.error('End Date & Time cannot be in the past or before Start Date & Time.');
    }
  }

  loadReferenceData(): void {
    this.isLoading = true;
    forkJoin({
      brands: this.dealService.getBrands(),
      categories: this.dealService.getCategories(),
      stores: this.dealService.getMyStores(),
      products: this.dealService.getMyProducts(),
    }).subscribe({
      next: ({ brands, categories, stores, products }) => {
        this.backendBrands = (brands || []).filter((b) => b.status !== 'DELETED');
        this.backendCategories = (categories || []).filter((c) => c.status !== 'DELETED');
        this.backendStores = (stores || []).filter((s) => s.status !== 'DELETED');
        this.backendProducts = products || [];

        this.brands = this.backendBrands.map((b) => b.brandName);
        this.categories = this.backendCategories.map((c) => c.categoryName);
        this.sources = this.backendStores.map((s) => s.storeName);

        if (this.editingDealId === null && !this.isAdmin) {
          this.dealSource = this.resolveDefaultSellerSource();
        }

        if (this.editingDealId !== null) {
          this.loadDealForEdit(this.editingDealId);
        } else {
          this.isLoading = false;
          this.cdr.detectChanges();
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.toast.error(err?.error?.message || 'Failed to load brands, categories, or stores from backend.');
        this.cdr.detectChanges();
      },
    });
  }

  private loadDealForEdit(dealId: number): void {
    this.dealService
      .getMyDealById(dealId)
      .pipe(
        switchMap((deal) =>
          this.dealService.getProductById(deal.productId).pipe(
            catchError(() => of(null as BackendProduct | null)),
            switchMap((product) => of({ deal, product }))
          )
        )
      )
      .subscribe({
        next: ({ deal, product }) => {
          this.editingProductId = deal.productId;
          const prod = product || this.backendProducts.find((p) => p.productId === deal.productId) || null;
          const brandObj = prod ? this.backendBrands.find((b) => b.brandId === prod.brandId) : undefined;
          const catObj = prod ? this.backendCategories.find((c) => c.categoryId === prod.categoryId) : undefined;
          const storeObj = this.backendStores.find((s) => s.storeId === deal.storeId);

          this.dealTitle = deal.dealTitle || '';
          this.brand = brandObj?.brandName || '';
          this.category = catObj?.categoryName || '';
          this.dealSource = storeObj?.storeName || (!this.isAdmin ? this.resolveDefaultSellerSource() : '');
          this.shortDescription = deal.couponDescription || prod?.shortDescription || '';
          this.fullDescription = deal.dealDescription || prod?.description || '';
          this.originalPrice = deal.originalPrice;
          this.discountedPrice = deal.discountedPrice;
          this.couponCode = deal.couponCode || '';
          this.dealType = deal.featured ? 'Deal of the Day' : 'Flash Sale';

          if (deal.dealStatus === 'DRAFT') this.status = 'Draft';
          else if (deal.dealStatus === 'SCHEDULED') this.status = 'Scheduled';
          else this.status = 'Active';

          if (deal.startDate) {
            this.startDate = this.toDatetimeLocal(new Date(deal.startDate));
            this.initialEditStartDate = this.startDate;
          }
          if (deal.endDate) {
            this.noExpiry = false;
            this.endDate = this.toDatetimeLocal(new Date(deal.endDate));
          } else {
            this.noExpiry = true;
            this.endDate = '';
          }

          const mergedImages = [
            deal.dealImageUrl,
            prod?.productImage,
            ...(prod?.galleryImages || []),
          ].filter((x): x is string => Boolean(x && x.trim()));
          this.images = Array.from(new Set(mergedImages));
          this.mainImageIndex = 0;

          this.selectedSizes = [...(prod?.availableSizes || [])];
          this.selectedColors = (prod?.availableColors || []).map((c) => {
            const gallery = Array.from(
              new Set(
                [c.imageUrl, ...(c.galleryImages || [])].filter(
                  (u): u is string => Boolean(u && u.trim())
                )
              )
            );
            return {
              name: c.name,
              hex: c.hex || '#111827',
              imageUrl: gallery[0] || undefined,
              galleryImages: gallery,
              availableSizes: Array.from(
                new Set((c.availableSizes || []).map((s) => s.trim()).filter(Boolean))
              ),
            };
          });
          this.variants = (prod?.variants || []).map((v) => ({ ...v }));
          this.showVariantMatrix = this.variants.length > 0;
          this.showOptionBuilder = this.selectedSizes.length > 0 || this.variantProfile.defaultExpanded;

          this.highlights = deal.additionalOffer
            ? deal.additionalOffer.split(' • ').map((s) => s.trim()).filter(Boolean)
            : [];

          this.isLoading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isLoading = false;
          this.toast.error(err?.error?.message || 'Failed to load deal details for editing.');
          this.cdr.detectChanges();
          this.router.navigate([this.authService.portalRoute('manage-deals')]);
        },
      });
  }

  get discountPercentage(): number {
    if (!this.originalPrice || !this.discountedPrice || this.originalPrice <= 0) return 0;
    const diff = this.originalPrice - this.discountedPrice;
    if (diff <= 0) return 0;
    return parseFloat(((diff / this.originalPrice) * 100).toFixed(1));
  }

  get mainImage(): string {
    return this.images[this.mainImageIndex] || this.selectedColors.find((c) => c.imageUrl)?.imageUrl || '';
  }

  get endsInText(): string {
    if (this.noExpiry || !this.endDate) return 'No Expiry · Ongoing Offer';
    const endMs = new Date(this.endDate).getTime();
    const nowMs = Date.now();
    const diffMs = endMs - nowMs;
    if (isNaN(endMs)) return 'Invalid date';
    if (diffMs <= 0) return 'Ended';

    const totalMinutes = Math.floor(diffMs / 60000);
    const totalHours = Math.floor(totalMinutes / 60);
    const days = Math.floor(totalHours / 24);

    if (days >= 1) {
      return `Ends in ${days} ${days === 1 ? 'day' : 'days'}`;
    }
    if (totalHours >= 1) {
      const remMins = totalMinutes % 60;
      return remMins > 0
        ? `Ends in ${totalHours}h ${remMins}m`
        : `Ends in ${totalHours} ${totalHours === 1 ? 'hour' : 'hours'}`;
    }
    return `Ends in ${Math.max(1, totalMinutes)} mins`;
  }

  goToStep(step: number): void {
    if (step >= 1 && step <= 4) {
      this.currentStep = step;
      if (step === 3) {
        this.refreshScheduleBounds();
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  nextStep(): void {
    if (this.currentStep < 4) {
      this.currentStep++;
      if (this.currentStep === 3) {
        this.refreshScheduleBounds();
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  prevStep(): void {
    if (this.currentStep > 1) {
      this.currentStep--;
      if (this.currentStep === 3) {
        this.refreshScheduleBounds();
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // Tags Management
  addTag(): void {
    const val = this.newTagInput.trim();
    if (val && !this.tags.includes(val)) {
      this.tags.push(val);
      this.newTagInput = '';
    }
  }

  removeTag(index: number): void {
    this.tags.splice(index, 1);
  }

  clearAllOptions(): void {
    this.selectedSizes = [];
    this.variants = this.variants.map((v) => ({ ...v, size: null })).filter((v) => Boolean(v.color));
    this.showVariantMatrix = this.variants.length > 0;
    this.showOptionBuilder = false;
  }

  // Highlights Management
  addHighlight(): void {
    const val = this.newHighlightInput.trim();
    if (val) {
      this.highlights.push(val);
      this.newHighlightInput = '';
    }
  }

  removeHighlight(index: number): void {
    this.highlights.splice(index, 1);
  }

  // Size & Colour Variants Management
  isSizeSelected(size: string): boolean {
    return this.selectedSizes.some((s) => s.toLowerCase() === size.trim().toLowerCase());
  }

  togglePresetSize(size: string): void {
    const idx = this.selectedSizes.findIndex((s) => s.toLowerCase() === size.toLowerCase());
    if (idx >= 0) {
      this.selectedSizes.splice(idx, 1);
    } else {
      this.selectedSizes.push(size);
    }
  }

  addCustomSize(): void {
    const clean = this.newSizeInput.trim();
    if (!clean) return;
    if (!this.isSizeSelected(clean)) {
      this.selectedSizes.push(clean);
    }
    this.newSizeInput = '';
  }

  removeSize(index: number): void {
    const removed = this.selectedSizes.splice(index, 1)[0];
    if (removed) {
      this.variants = this.variants.filter((v) => (v.size || '').toLowerCase() !== removed.toLowerCase());
    }
  }

  isColorSelected(name: string): boolean {
    return this.selectedColors.some((c) => c.name.toLowerCase() === name.trim().toLowerCase());
  }

  togglePresetColor(preset: ProductColorOption): void {
    const idx = this.selectedColors.findIndex((c) => c.name.toLowerCase() === preset.name.toLowerCase());
    if (idx >= 0) {
      this.selectedColors.splice(idx, 1);
    } else {
      this.selectedColors.push({ ...preset, galleryImages: [], availableSizes: [] });
    }
  }

  addCustomColor(): void {
    const name = this.newColorName.trim();
    if (!name) return;
    if (!this.isColorSelected(name)) {
      const initUrl = this.newColorImageUrl.trim();
      this.selectedColors.push({
        name,
        hex: this.newColorHex || '#111827',
        imageUrl: initUrl || undefined,
        galleryImages: initUrl ? [initUrl] : [],
        availableSizes: [],
      });
    }
    this.newColorName = '';
    this.newColorImageUrl = '';
  }

  getColorPresetSizes(): string[] {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const item of [...this.selectedSizes, ...this.variantProfile.presets]) {
      const clean = (item || '').trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        list.push(clean);
      }
    }
    return list;
  }

  getColorSizes(color: ProductColorOption): string[] {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of color.availableSizes || []) {
      const clean = (raw || '').trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        list.push(clean);
      }
    }
    return list;
  }

  getCustomOnlyColorSizes(color: ProductColorOption): string[] {
    const presetKeys = new Set(this.getColorPresetSizes().map((p) => p.toLowerCase()));
    return this.getColorSizes(color).filter((s) => !presetKeys.has(s.toLowerCase()));
  }

  isColorSizeSelected(color: ProductColorOption, size: string): boolean {
    const target = size.trim().toLowerCase();
    return this.getColorSizes(color).some((s) => s.toLowerCase() === target);
  }

  getColorSizeDraft(colorName: string): string {
    return this.colorSizeDrafts[colorName.trim().toLowerCase()] || '';
  }

  setColorSizeDraft(colorName: string, value: string): void {
    this.colorSizeDrafts[colorName.trim().toLowerCase()] = value;
  }

  toggleColorSize(index: number, size: string): void {
    const color = this.selectedColors[index];
    const clean = (size || '').trim();
    if (!color || !clean) return;
    const current = this.getColorSizes(color);
    const existingIdx = current.findIndex((s) => s.toLowerCase() === clean.toLowerCase());
    if (existingIdx >= 0) {
      current.splice(existingIdx, 1);
    } else {
      current.push(clean);
    }
    color.availableSizes = current;
    if (this.showVariantMatrix) {
      this.generateVariantCombinations();
    }
  }

  addCustomSizeToColor(index: number): void {
    const color = this.selectedColors[index];
    if (!color) return;
    const key = color.name.trim().toLowerCase();
    const clean = (this.colorSizeDrafts[key] || '').trim();
    if (!clean) return;
    const current = this.getColorSizes(color);
    if (!current.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      color.availableSizes = [...current, clean];
      if (this.showVariantMatrix) {
        this.generateVariantCombinations();
      }
    }
    this.colorSizeDrafts[key] = '';
  }

  removeColorSizeByValue(index: number, size: string): void {
    const color = this.selectedColors[index];
    if (!color) return;
    const target = size.trim().toLowerCase();
    color.availableSizes = this.getColorSizes(color).filter((s) => s.toLowerCase() !== target);
    if (this.showVariantMatrix) {
      this.generateVariantCombinations();
    }
  }

  copyGlobalSizesToColor(index: number): void {
    const color = this.selectedColors[index];
    if (!color || this.selectedSizes.length === 0) return;
    color.availableSizes = Array.from(new Set(this.selectedSizes.map((s) => s.trim()).filter(Boolean)));
    if (this.showVariantMatrix) {
      this.generateVariantCombinations();
    }
  }

  clearColorSizes(index: number): void {
    const color = this.selectedColors[index];
    if (!color) return;
    color.availableSizes = [];
    if (this.showVariantMatrix) {
      this.generateVariantCombinations();
    }
  }

  getColorGallery(color: ProductColorOption): string[] {
    return Array.from(
      new Set(
        [color.imageUrl, ...(color.galleryImages || [])].filter(
          (u): u is string => Boolean(u && u.trim())
        )
      )
    );
  }

  removeColor(index: number): void {
    const removed = this.selectedColors.splice(index, 1)[0];
    if (removed) {
      this.variants = this.variants.filter((v) => (v.color || '').toLowerCase() !== removed.name.toLowerCase());
    }
  }

  syncColorImageToVariants(color: ProductColorOption): void {
    const targetName = color.name.trim().toLowerCase();
    const imgUrl = color.imageUrl?.trim() || null;
    for (const v of this.variants) {
      if ((v.color || '').trim().toLowerCase() === targetName) {
        v.imageUrl = imgUrl;
      }
    }
  }

  setColorDefaultImage(index: number, url: string): void {
    const color = this.selectedColors[index];
    if (!color || !url) return;
    const rest = this.getColorGallery(color).filter((u) => u !== url);
    color.imageUrl = url;
    color.galleryImages = [url, ...rest];
    this.syncColorImageToVariants(color);
  }

  removeColorImage(index: number, url: string): void {
    const color = this.selectedColors[index];
    if (!color) return;
    const nextList = this.getColorGallery(color).filter((u) => u !== url);
    color.galleryImages = nextList;
    color.imageUrl = nextList[0] || '';
    this.syncColorImageToVariants(color);
  }

  isImageAssignedToColor(color: ProductColorOption, url: string): boolean {
    const clean = (url || '').trim();
    if (!clean) return false;
    return this.getColorGallery(color).includes(clean);
  }

  getAssignedColorForImage(url: string): string {
    const clean = (url || '').trim();
    if (!clean) return '';
    const match = this.selectedColors.find((c) => this.getColorGallery(c).includes(clean));
    return match ? match.name : '';
  }

  assignImageToColor(url: string, colorName: string): void {
    const cleanUrl = (url || '').trim();
    if (!cleanUrl) return;
    const targetLower = (colorName || '').trim().toLowerCase();

    for (const c of this.selectedColors) {
      const next = this.getColorGallery(c).filter((u) => u !== cleanUrl);
      c.galleryImages = next;
      c.imageUrl = next[0] || '';
      this.syncColorImageToVariants(c);
    }

    if (targetLower) {
      const targetColor = this.selectedColors.find((c) => c.name.trim().toLowerCase() === targetLower);
      if (targetColor) {
        const nextList = [...this.getColorGallery(targetColor), cleanUrl];
        targetColor.galleryImages = nextList;
        targetColor.imageUrl = nextList[0];
        this.syncColorImageToVariants(targetColor);
      }
    }
  }

  toggleTopImageForColor(index: number, url: string): void {
    const clean = (url || '').trim();
    const color = this.selectedColors[index];
    if (!clean || !color) return;
    const current = this.getColorGallery(color);
    const nextList = current.includes(clean)
      ? current.filter((u) => u !== clean)
      : [...current, clean];
    color.galleryImages = nextList;
    color.imageUrl = nextList[0] || '';
    this.syncColorImageToVariants(color);
  }

  clearColorImage(index: number): void {
    const color = this.selectedColors[index];
    if (!color) return;
    color.imageUrl = '';
    color.galleryImages = [];
    this.syncColorImageToVariants(color);
  }

  private uploadImageFiles(files: File[]) {
    return forkJoin(
      files.map((file) =>
        this.dealService.uploadImage(file).pipe(
          map((res) => ({
            ok: true as const,
            url: (res?.url || '').trim(),
            name: file.name,
            error: '',
          })),
          catchError((err) =>
            of({
              ok: false as const,
              url: '',
              name: file.name,
              error: err?.error?.message || `Failed to upload ${file.name}`,
            })
          )
        )
      )
    ).pipe(
      map((results) => ({
        uploadedUrls: results.filter((r) => r.ok && r.url).map((r) => r.url),
        failedCount: results.filter((r) => !r.ok || !r.url).length,
        firstError: results.find((r) => !r.ok)?.error || '',
      }))
    );
  }

  onColorImagesSelected(event: any, index: number): void {
    const fileList: FileList | undefined = event.target?.files;
    const color = this.selectedColors[index];
    if (!fileList || fileList.length === 0 || !color) return;

    const files = Array.from(fileList);
    this.uploadingColorIndex = index;
    this.uploadImageFiles(files).subscribe({
      next: ({ uploadedUrls, failedCount, firstError }) => {
        this.uploadingColorIndex = null;
        if (uploadedUrls.length > 0) {
          const merged = Array.from(new Set([...this.getColorGallery(color), ...uploadedUrls]));
          color.galleryImages = merged;
          color.imageUrl = merged[0];
          this.syncColorImageToVariants(color);
          this.toast.success(
            `${uploadedUrls.length} photo${uploadedUrls.length > 1 ? 's' : ''} added for ${color.name}.`
          );
        }
        if (failedCount > 0) {
          this.toast.error(firstError || `${failedCount} file(s) could not be uploaded.`);
        }
        if (event.target) event.target.value = '';
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.uploadingColorIndex = null;
        if (event.target) event.target.value = '';
        this.toast.error(err?.error?.message || `Failed to upload photo for ${color.name}.`);
        this.cdr.detectChanges();
      },
    });
  }

  generateVariantCombinations(): void {
    const colors = this.selectedColors.length > 0 ? this.selectedColors : [undefined];
    const hasAnySize =
      this.selectedSizes.length > 0 ||
      this.selectedColors.some((c) => this.getColorSizes(c).length > 0);
    if (!hasAnySize && colors[0] === undefined) {
      this.toast.error('Please select at least one Size or Colour first.');
      return;
    }

    const existingMap = new Map<string, ProductVariantOption>();
    for (const v of this.variants) {
      const key = `${(v.size || '').toLowerCase()}|${(v.color || '').toLowerCase()}`;
      existingMap.set(key, v);
    }

    const nextVariants: ProductVariantOption[] = [];
    for (const color of colors) {
      const colorSpecificSizes = color ? this.getColorSizes(color) : [];
      const sizes =
        colorSpecificSizes.length > 0
          ? colorSpecificSizes
          : this.selectedSizes.length > 0
            ? this.selectedSizes
            : [undefined];

      for (const size of sizes) {
        const key = `${(size || '').toLowerCase()}|${(color?.name || '').toLowerCase()}`;
        const prev = existingMap.get(key);
        nextVariants.push(
          prev
            ? { ...prev, imageUrl: prev.imageUrl || color?.imageUrl }
            : {
                size: size ?? null,
                color: color?.name ?? null,
                stock: this.maxQuantity ? Number(this.maxQuantity) : 10,
                originalPrice: null,
                price: null,
                imageUrl: color?.imageUrl ?? null,
              }
        );
      }
    }
    this.variants = nextVariants;
    this.showVariantMatrix = true;
  }

  removeVariantRow(index: number): void {
    this.variants.splice(index, 1);
  }

  // Image Management
  setMainImage(index: number): void {
    this.mainImageIndex = index;
  }

  removeImage(index: number): void {
    this.images.splice(index, 1);
    if (this.images.length === 0) {
      this.mainImageIndex = 0;
      this.uploadedFileName = '';
    } else if (this.mainImageIndex >= this.images.length) {
      this.mainImageIndex = 0;
    }
  }

  onFileSelected(event: any, replaceMain: boolean = false): void {
    const fileList: FileList | undefined = event.target?.files;
    if (!fileList || fileList.length === 0) {
      return;
    }

    const files = Array.from(fileList);
    this.isUploadingImage = true;
    this.uploadImageFiles(files).subscribe({
      next: ({ uploadedUrls, failedCount, firstError }) => {
        this.isUploadingImage = false;
        if (uploadedUrls.length > 0) {
          if (replaceMain && this.images.length > 0 && uploadedUrls.length === 1) {
            this.images[this.mainImageIndex] = uploadedUrls[0];
            this.uploadedFileName = files[0].name;
          } else {
            const hadNoImages = this.images.length === 0;
            for (const url of uploadedUrls) {
              if (!this.images.includes(url)) {
                this.images.push(url);
              }
            }
            if (hadNoImages && this.images.length > 0) {
              this.mainImageIndex = 0;
              this.uploadedFileName = files[0].name;
            }
          }
          this.toast.success(
            `${uploadedUrls.length} image${uploadedUrls.length > 1 ? 's' : ''} uploaded successfully.`
          );
        }
        if (failedCount > 0) {
          this.toast.error(firstError || `${failedCount} image(s) failed to upload.`);
        }
        if (event.target) event.target.value = '';
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isUploadingImage = false;
        if (event.target) event.target.value = '';
        this.toast.error(err?.error?.message || 'Failed to upload image. Ensure you are logged in as Admin/Seller.');
        this.cdr.detectChanges();
      },
    });
  }

  // Quick Brand / Category Add (persisted to backend)
  onBrandNameInput(event: Event): void {
    this.newBrandName = formatCapitalizedInputEvent(event);
  }

  onCategoryNameInput(event: Event): void {
    this.newCategoryName = formatCapitalizedInputEvent(event);
  }

  openAddBrand(): void {
    this.showAddBrandModal = true;
  }

  closeAddBrand(): void {
    this.showAddBrandModal = false;
    this.newBrandName = '';
  }

  saveBrand(): void {
    const name = capitalizeFirstLetter(this.newBrandName);
    if (!name) return;

    const userId = this.authService.currentUser()?.userId ?? undefined;
    this.dealService.createBrand(name, userId).subscribe({
      next: (created) => {
        this.backendBrands.push(created);
        if (!this.brands.includes(created.brandName)) {
          this.brands.push(created.brandName);
        }
        this.brand = created.brandName;
        this.closeAddBrand();
        this.toast.success(`Brand "${created.brandName}" added.`);
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.toast.error(err?.error?.message || 'Failed to create brand (Admin or Seller login required).');
        this.closeAddBrand();
        this.cdr.detectChanges();
      },
    });
  }

  openAddCategory(): void {
    this.showAddCategoryModal = true;
  }

  closeAddCategory(): void {
    this.showAddCategoryModal = false;
    this.newCategoryName = '';
  }

  saveCategory(): void {
    const name = capitalizeFirstLetter(this.newCategoryName);
    if (!name) return;

    const userId = this.authService.currentUser()?.userId ?? undefined;
    this.dealService.createCategory(name, userId).subscribe({
      next: (created) => {
        this.backendCategories.push(created);
        if (!this.categories.includes(created.categoryName)) {
          this.categories.push(created.categoryName);
        }
        this.category = created.categoryName;
        this.onCategoryChanged();
        this.closeAddCategory();
        this.toast.success(`Category "${created.categoryName}" added.`);
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.toast.error(err?.error?.message || 'Failed to create category (Admin or Seller login required).');
        this.closeAddCategory();
        this.cdr.detectChanges();
      },
    });
  }

  private resolveDefaultSellerSource(): string {
    const preferredName = (this.authService.currentUser()?.sellerProfile?.businessName || '').trim().toLowerCase();
    if (preferredName) {
      const matched = this.backendStores.find((s) => s.storeName.trim().toLowerCase() === preferredName);
      if (matched) {
        return matched.storeName;
      }
    }
    return this.sources[0] || '';
  }

  openAddSource(): void {
    if (!this.isAdmin) return;
    this.showAddSourceModal = true;
  }

  closeAddSource(): void {
    this.showAddSourceModal = false;
    this.newSourceName = '';
    this.newSourceWebsite = '';
  }

  saveSource(): void {
    if (!this.isAdmin) return;
    const name = this.newSourceName.trim();
    if (!name) return;

    const userId = this.authService.currentUser()?.userId ?? undefined;
    this.dealService.createStore(name, this.newSourceWebsite, userId).subscribe({
      next: (created) => {
        this.backendStores.push(created);
        if (!this.sources.includes(created.storeName)) {
          this.sources.push(created.storeName);
        }
        this.dealSource = created.storeName;
        this.closeAddSource();
        this.toast.success(`Store "${created.storeName}" added.`);
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.toast.error(err?.error?.message || 'Failed to create source/store (Admin or Seller login required).');
        this.closeAddSource();
        this.cdr.detectChanges();
      },
    });
  }

  private mapDealStatus(uiStatus: string): 'DRAFT' | 'SCHEDULED' | 'ACTIVE' {
    const s = (uiStatus || '').toUpperCase();
    if (s === 'DRAFT') return 'DRAFT';
    if (s === 'SCHEDULED') return 'SCHEDULED';
    return 'ACTIVE';
  }

  private safeImageUrl(img: string): string | undefined {
    if (!img || img.startsWith('data:')) {
      return undefined;
    }
    return img.slice(0, 500);
  }

  // Final Action: Create Product (if needed) -> Create Deal in Backend
  publishDeal(): void {
    if (!this.dealTitle.trim()) {
      this.toast.error('Deal Title is required.');
      return;
    }
    if (!this.originalPrice || this.originalPrice <= 0 || this.discountedPrice === null || this.discountedPrice < 0) {
      this.toast.error('Please enter valid original and discounted prices.');
      return;
    }
    if (!this.startDate || (!this.noExpiry && !this.endDate)) {
      this.toast.error(
        this.noExpiry
          ? 'Please select Start Date & Time.'
          : 'Please select both Start Date & Time and End Date & Time.'
      );
      return;
    }
    const startMs = new Date(this.startDate).getTime();
    const nowMinMs = this.scheduleMinTimestampMs || Date.now() - 60000;
    const startChangedInEdit = this.isEditMode && this.startDate !== this.initialEditStartDate;
    if (isNaN(startMs)) {
      this.toast.error('Please enter a valid Start Date & Time.');
      return;
    }
    if ((!this.isEditMode || startChangedInEdit) && startMs < nowMinMs - 60000) {
      this.toast.error('Start Date & Time cannot be a past date or time.');
      return;
    }
    if (!this.noExpiry) {
      const endMs = new Date(this.endDate).getTime();
      if (isNaN(endMs)) {
        this.toast.error('Please enter a valid End Date & Time.');
        return;
      }
      if (endMs <= startMs || endMs <= Date.now() - 60000) {
        this.toast.error('End Date & Time must be in the future and after Start Date & Time.');
        return;
      }
    }

    const selectedBrand = this.backendBrands.find((b) => b.brandName === this.brand);
    const selectedCategory = this.backendCategories.find((c) => c.categoryName === this.category);
    const selectedStore = this.backendStores.find((s) => s.storeName === this.dealSource);

    if (!selectedStore && !this.isAdmin) {
      this.toast.error('Your default seller store could not be found. Please contact admin or re-login.');
      return;
    }

    if (!selectedBrand || !selectedCategory || !selectedStore) {
      this.toast.error('Please select a valid Brand, Category, and Deal Source (Store) from the list.');
      return;
    }

    const userId = this.authService.currentUser()?.userId ?? undefined;
    const existingProduct = this.backendProducts.find(
      (p) => p.productName.trim().toLowerCase() === this.dealTitle.trim().toLowerCase()
    );

    const cleanColors = this.selectedColors.map((c) => {
      const cleanList = this.getColorGallery(c)
        .map((u) => this.safeImageUrl(u))
        .filter((x): x is string => Boolean(x));
      return {
        name: c.name,
        hex: c.hex || '#111827',
        imageUrl: cleanList[0] || null,
        galleryImages: cleanList,
        availableSizes: this.getColorSizes(c),
      };
    });

    const mergedSizesMap = new Map<string, string>();
    for (const s of this.selectedSizes) {
      const clean = s.trim();
      if (clean) mergedSizesMap.set(clean.toLowerCase(), clean);
    }
    for (const c of cleanColors) {
      for (const s of c.availableSizes) {
        if (s) mergedSizesMap.set(s.toLowerCase(), s);
      }
    }
    const mergedSizes = Array.from(mergedSizesMap.values());

    const safeImg =
      this.safeImageUrl(this.mainImage) ||
      cleanColors.find((c) => c.imageUrl)?.imageUrl ||
      undefined;
    const safeGallery = Array.from(
      new Set(
        this.images
          .map((img) => this.safeImageUrl(img))
          .filter((x): x is string => Boolean(x))
      )
    );
    const slug = this.dealTitle
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const colorImageMap = new Map<string, string>();
    for (const c of cleanColors) {
      if (c.name?.trim() && c.imageUrl) {
        colorImageMap.set(c.name.trim().toLowerCase(), c.imageUrl);
      }
    }

    const cleanVariants = this.variants
      .filter((v) => (v.size && v.size.trim()) || (v.color && v.color.trim()))
      .map((v) => {
        const colorKey = (v.color || '').trim().toLowerCase();
        const syncedImg = colorKey ? (colorImageMap.get(colorKey) ?? (v.imageUrl?.trim() || null)) : (v.imageUrl?.trim() || null);
        return {
          size: v.size?.trim() || null,
          color: v.color?.trim() || null,
          stock: v.stock !== undefined && v.stock !== null ? Math.max(0, Number(v.stock)) : null,
          originalPrice:
            v.originalPrice !== undefined && v.originalPrice !== null && Number(v.originalPrice) > 0
              ? Number(v.originalPrice)
              : null,
          price: v.price !== undefined && v.price !== null && Number(v.price) >= 0 ? Number(v.price) : null,
          sku: v.sku?.trim() || null,
          imageUrl: syncedImg,
        };
      });

    const productMetaPayload = {
      brandId: selectedBrand.brandId,
      categoryId: selectedCategory.categoryId,
      productName: this.dealTitle.trim(),
      shortDescription: this.shortDescription.trim() || undefined,
      description: this.fullDescription.trim() || undefined,
      productImage: safeImg,
      availableSizes: mergedSizes,
      availableColors: cleanColors,
      variants: cleanVariants,
      galleryImages: safeGallery,
    };

    const productObs = existingProduct
      ? (mergedSizes.length > 0 ||
         this.selectedColors.length > 0 ||
         cleanVariants.length > 0 ||
         safeGallery.length > 0
          ? this.dealService
              .updateProduct(existingProduct.productId, { ...productMetaPayload, updatedBy: userId })
              .pipe(catchError(() => of(existingProduct)))
          : of(existingProduct))
      : this.dealService.createProduct({
          ...productMetaPayload,
          productCode: `${slug || 'product'}-${Date.now()}`,
          status: 'ACTIVE',
          createdBy: userId,
        });

    this.isPublishing = true;

    if (this.isEditMode && this.editingDealId !== null) {
      const dealUrl = selectedStore.websiteUrl
        ? `${selectedStore.websiteUrl.replace(/\/$/, '')}/deals/${slug || 'offer'}`
        : `https://flashdeals.com/deals/${slug || 'offer'}`;

      const updateProdObs =
        this.editingProductId !== null
          ? this.dealService
              .updateProduct(this.editingProductId, { ...productMetaPayload, updatedBy: userId })
              .pipe(catchError(() => of(null)))
          : of(null);

      updateProdObs
        .pipe(
          switchMap(() =>
            this.dealService.updateDeal(this.editingDealId!, {
              productId: this.editingProductId ?? existingProduct?.productId,
              storeId: selectedStore.storeId,
              dealTitle: this.dealTitle.trim(),
              dealDescription: this.fullDescription.trim() || this.shortDescription.trim(),
              dealImageUrl: safeImg,
              currencyCode: 'INR',
              originalPrice: Number(this.originalPrice),
              discountedPrice: Number(this.discountedPrice),
              couponCode: this.couponCode?.trim() || undefined,
              couponDescription: this.shortDescription.trim() || undefined,
              additionalOffer: this.highlights.length > 0 ? this.highlights.join(' • ') : undefined,
              dealUrl,
              startDate: new Date(this.startDate).toISOString(),
              endDate: this.noExpiry ? null : new Date(this.endDate).toISOString(),
              clearEndDate: this.noExpiry,
              featured: this.dealType === 'Deal of the Day' || this.dealType === 'Exclusive',
              dealStatus: this.mapDealStatus(this.status),
              updatedBy: userId,
            })
          )
        )
        .subscribe({
          next: () => {
            this.isPublishing = false;
            this.showSuccessModal = true;
            this.cdr.detectChanges();
          },
          error: (err) => {
            this.isPublishing = false;
            this.toast.error(err?.error?.message || 'Failed to update deal.');
            this.cdr.detectChanges();
          },
        });
      return;
    }

    productObs
      .pipe(
        switchMap((product) => {
          if (!existingProduct) {
            this.backendProducts.push(product);
          }

          const dealUrl = selectedStore.websiteUrl
            ? `${selectedStore.websiteUrl.replace(/\/$/, '')}/deals/${slug || 'offer'}`
            : `https://flashdeals.com/deals/${slug || 'offer'}`;

          return this.dealService.createDeal({
            productId: product.productId,
            storeId: selectedStore.storeId,
            dealTitle: this.dealTitle.trim(),
            dealDescription: this.fullDescription.trim() || this.shortDescription.trim(),
            dealImageUrl: safeImg,
            currencyCode: 'INR',
            originalPrice: Number(this.originalPrice),
            discountedPrice: Number(this.discountedPrice),
            couponCode: this.couponCode?.trim() || undefined,
            couponDescription: this.shortDescription.trim() || undefined,
            additionalOffer: this.highlights.length > 0 ? this.highlights.join(' • ') : undefined,
            dealUrl,
            startDate: new Date(this.startDate).toISOString(),
            endDate: this.noExpiry ? null : new Date(this.endDate).toISOString(),
            featured: this.dealType === 'Deal of the Day' || this.dealType === 'Exclusive',
            dealStatus: this.mapDealStatus(this.status),
            createdBy: userId,
          });
        })
      )
      .subscribe({
        next: () => {
          this.isPublishing = false;
          this.showSuccessModal = true;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isPublishing = false;
          if (err?.status === 401 || err?.status === 403) {
            this.toast.error('Admin or Seller login required to publish a deal. Please sign in first.');
          } else {
            this.toast.error(err?.error?.message || 'Failed to publish deal. Please check all fields.');
          }
          this.cdr.detectChanges();
        },
      });
  }

  closeSuccessModal(): void {
    this.showSuccessModal = false;
  }

  resetForm(): void {
    this.currentStep = 1;
    this.showSuccessModal = false;
    this.dealTitle = '';
    this.brand = '';
    this.shortDescription = '';
    this.category = '';
    this.fullDescription = '';
    this.dealSource = this.isAdmin ? '' : this.resolveDefaultSellerSource();
    this.images = [];
    this.mainImageIndex = 0;
    this.uploadedFileName = '';
    this.tags = [];
    this.highlights = [];
    this.selectedSizes = [];
    this.selectedColors = [];
    this.colorSizeDrafts = {};
    this.variants = [];
    this.showOptionBuilder = false;
    this.showVariantMatrix = false;
    this.newSizeInput = '';
    this.newColorName = '';
    this.newColorImageUrl = '';
    this.originalPrice = null;
    this.discountedPrice = null;
    this.couponCode = '';
    this.maxQuantity = '';
    this.noExpiry = false;
    this.initialEditStartDate = '';
    this.initDefaultScheduleDates();
  }
}
