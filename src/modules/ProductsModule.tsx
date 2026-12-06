import * as React from 'react';
import { type ColumnDef } from '@/src/components/shared/DataTable';
import { Edit2, ImagePlus, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/src/components/shared/DataTable';
import { PageHeader } from '@/src/components/shared/PageHeader';
import { StatusText } from '@/src/components/shared/StatusText';
import { Button } from '@/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/src/components/ui/dialog';
import { Input, Textarea } from '@/src/components/ui/input';
import { Label } from '@/src/components/ui/label';
import { SelectField } from '@/src/components/ui/select';
import { Switch } from '@/src/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { supabase, uploadFileToBucket } from '@/src/lib/supabase';
import {
  formatBRL,
  formatDateTime,
  formatNumber,
  getErrorMessage,
  slugify,
} from '@/src/lib/utils';
import type {
  Category,
  Coupon,
  Product,
  ProductPriceHistory,
} from '@/src/types/database';

function getProfPrice(product: Product): number {
  const pp = product.product_prices;
  if (!pp) return 0;
  if (Array.isArray(pp)) return Number(pp[0]?.professional_price ?? 0);
  return Number(pp.professional_price ?? 0);
}

export function ProductsModule() {
  const [products, setProducts] = React.useState<Product[]>([]);
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [priceHistory, setPriceHistory] = React.useState<ProductPriceHistory[]>([]);
  const [coupons, setCoupons] = React.useState<Coupon[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Product Form Modal
  const [productModalOpen, setProductModalOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<Product | null>(null);
  const [pSku, setPSku] = React.useState('');
  const [pName, setPName] = React.useState('');
  const [pSlug, setPSlug] = React.useState('');
  const [pDescription, setPDescription] = React.useState('');
  const [pIngredients, setPIngredients] = React.useState('');
  const [pUsageInfo, setPUsageInfo] = React.useState('');
  const [pCategoryId, setPCategoryId] = React.useState('');
  const [pImages, setPImages] = React.useState<string[]>([]);
  const [pBadge, setPBadge] = React.useState('');
  const [pIsFeatured, setPIsFeatured] = React.useState(false);
  const [pIsNew, setPIsNew] = React.useState(false);
  const [pActive, setPActive] = React.useState(true);
  const [pStock, setPStock] = React.useState('0');
  const [pPublicPrice, setPPublicPrice] = React.useState('0');
  const [pProfPrice, setPProfPrice] = React.useState('0');
  const [pCommissionEligible, setPCommissionEligible] = React.useState(true);
  const [uploadingImage, setUploadingImage] = React.useState(false);
  const [savingProduct, setSavingProduct] = React.useState(false);

  // Category Form Modal
  const [catModalOpen, setCatModalOpen] = React.useState(false);
  const [editingCat, setEditingCat] = React.useState<Category | null>(null);
  const [cName, setCName] = React.useState('');
  const [cSlug, setCSlug] = React.useState('');
  const [cDescription, setCDescription] = React.useState('');
  const [cSortOrder, setCSortOrder] = React.useState('0');
  const [cActive, setCActive] = React.useState(true);
  const [savingCat, setSavingCat] = React.useState(false);

  // Coupon Form Modal
  const [couponModalOpen, setCouponModalOpen] = React.useState(false);
  const [editingCoupon, setEditingCoupon] = React.useState<Coupon | null>(null);
  const [cpCode, setCpCode] = React.useState('');
  const [cpPercentOff, setCpPercentOff] = React.useState('');
  const [cpAmountOff, setCpAmountOff] = React.useState('');
  const [cpValidUntil, setCpValidUntil] = React.useState('');
  const [cpMaxUses, setCpMaxUses] = React.useState('');
  const [cpActive, setCpActive] = React.useState(true);
  const [savingCoupon, setSavingCoupon] = React.useState(false);

  // History filter
  const [historyProductFilter, setHistoryProductFilter] = React.useState('');

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes, histRes, coupRes] = await Promise.all([
        supabase
          .from('products')
          .select('*, categories(id, name), product_prices(professional_price)')
          .order('created_at', { ascending: false }),
        supabase.from('categories').select('*').order('sort_order', { ascending: true }),
        supabase
          .from('product_price_history')
          .select('*, products(name, sku)')
          .order('created_at', { ascending: false })
          .limit(300),
        supabase.from('coupons').select('*').order('created_at', { ascending: false }),
      ]);

      if (prodRes.error) throw prodRes.error;
      if (catRes.error) throw catRes.error;
      setProducts((prodRes.data as Product[]) || []);
      setCategories((catRes.data as Category[]) || []);
      setPriceHistory((histRes.data as ProductPriceHistory[]) || []);
      setCoupons((coupRes.data as Coupon[]) || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao carregar catálogo de produtos.'));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openProductForm = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setPSku(product.sku || '');
      setPName(product.name || '');
      setPSlug(product.slug || '');
      setPDescription(product.description || '');
      setPIngredients(product.ingredients || '');
      setPUsageInfo(product.usage_info || '');
      setPCategoryId(product.category_id || '');
      setPImages(Array.isArray(product.images) ? product.images : []);
      setPBadge(product.badge || '');
      setPIsFeatured(Boolean(product.is_featured));
      setPIsNew(Boolean(product.is_new));
      setPActive(Boolean(product.active));
      setPStock(String(product.stock ?? 0));
      setPPublicPrice(String(product.public_price ?? 0));
      setPProfPrice(String(getProfPrice(product)));
      setPCommissionEligible(Boolean(product.commission_eligible ?? true));
    } else {
      setEditingProduct(null);
      setPSku('');
      setPName('');
      setPSlug('');
      setPDescription('');
      setPIngredients('');
      setPUsageInfo('');
      setPCategoryId(categories[0]?.id || '');
      setPImages([]);
      setPBadge('');
      setPIsFeatured(false);
      setPIsNew(false);
      setPActive(true);
      setPStock('0');
      setPPublicPrice('0');
      setPProfPrice('0');
      setPCommissionEligible(true);
    }
    setProductModalOpen(true);
  };

  const handleUploadProductImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingImage(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const { publicUrl } = await uploadFileToBucket('product-images', file, 'products');
        uploadedUrls.push(publicUrl);
      }
      setPImages((prev) => [...prev, ...uploadedUrls]);
      toast.success('Imagem(ns) enviada(s) para product-images.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao enviar imagem.'));
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) {
      toast.error('Nome do produto é obrigatório.');
      return;
    }

    setSavingProduct(true);
    try {
      const payload = {
        sku: pSku.trim() || null,
        name: pName.trim(),
        slug: (pSlug.trim() || slugify(pName)).trim(),
        description: pDescription.trim() || null,
        ingredients: pIngredients.trim() || null,
        usage_info: pUsageInfo.trim() || null,
        category_id: pCategoryId || null,
        images: pImages,
        badge: pBadge.trim() || null,
        is_featured: pIsFeatured,
        is_new: pIsNew,
        active: pActive,
        stock: Number(pStock) || 0,
        public_price: Number(pPublicPrice) || 0,
        commission_eligible: pCommissionEligible,
      };

      let productId = editingProduct?.id;
      if (editingProduct) {
        const { error } = await supabase
          .from('products')
          .update(payload)
          .eq('id', editingProduct.id);
        if (error) throw error;
      } else {
        const { data: inserted, error } = await supabase
          .from('products')
          .insert(payload)
          .select('id')
          .single();
        if (error) throw error;
        productId = inserted.id;
      }

      if (productId) {
        const { error: priceError } = await supabase.from('product_prices').upsert(
          {
            product_id: productId,
            professional_price: Number(pProfPrice) || 0,
          },
          { onConflict: 'product_id' }
        );
        if (priceError) throw priceError;
      }

      toast.success(editingProduct ? 'Produto atualizado.' : 'Produto cadastrado.');
      setProductModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar produto.'));
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    try {
      const { error } = await supabase.from('products').delete().eq('id', product.id);
      if (error) throw error;
      toast.success('Produto removido.');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao excluir produto.'));
    }
  };

  // Categories CRUD
  const openCategoryForm = (cat?: Category) => {
    if (cat) {
      setEditingCat(cat);
      setCName(cat.name);
      setCSlug(cat.slug);
      setCDescription(cat.description || '');
      setCSortOrder(String(cat.sort_order ?? 0));
      setCActive(Boolean(cat.active ?? true));
    } else {
      setEditingCat(null);
      setCName('');
      setCSlug('');
      setCDescription('');
      setCSortOrder('0');
      setCActive(true);
    }
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCat(true);
    try {
      const payload = {
        name: cName.trim(),
        slug: (cSlug.trim() || slugify(cName)).trim(),
        description: cDescription.trim() || null,
        sort_order: Number(cSortOrder) || 0,
        active: cActive,
      };
      if (editingCat) {
        const { error } = await supabase
          .from('categories')
          .update(payload)
          .eq('id', editingCat.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('categories').insert(payload);
        if (error) throw error;
      }
      toast.success(editingCat ? 'Categoria atualizada.' : 'Categoria criada.');
      setCatModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar categoria.'));
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    try {
      const { error } = await supabase.from('categories').delete().eq('id', cat.id);
      if (error) throw error;
      toast.success('Categoria removida.');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao remover categoria.'));
    }
  };

  // Coupons CRUD
  const openCouponForm = (coupon?: Coupon) => {
    if (coupon) {
      setEditingCoupon(coupon);
      setCpCode(coupon.code);
      setCpPercentOff(coupon.percent_off != null ? String(coupon.percent_off) : '');
      setCpAmountOff(coupon.amount_off != null ? String(coupon.amount_off) : '');
      setCpValidUntil(coupon.valid_until ? coupon.valid_until.slice(0, 16) : '');
      setCpMaxUses(coupon.max_uses != null ? String(coupon.max_uses) : '');
      setCpActive(Boolean(coupon.active));
    } else {
      setEditingCoupon(null);
      setCpCode('');
      setCpPercentOff('');
      setCpAmountOff('');
      setCpValidUntil('');
      setCpMaxUses('');
      setCpActive(true);
    }
    setCouponModalOpen(true);
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCoupon(true);
    try {
      const payload = {
        code: cpCode.trim().toUpperCase(),
        percent_off: cpPercentOff ? Number(cpPercentOff) : null,
        amount_off: cpAmountOff ? Number(cpAmountOff) : null,
        valid_until: cpValidUntil ? new Date(cpValidUntil).toISOString() : null,
        max_uses: cpMaxUses ? Number(cpMaxUses) : null,
        active: cpActive,
      };
      if (editingCoupon) {
        const { error } = await supabase
          .from('coupons')
          .update(payload)
          .eq('id', editingCoupon.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('coupons').insert(payload);
        if (error) throw error;
      }
      toast.success(editingCoupon ? 'Cupom atualizado.' : 'Cupom criado.');
      setCouponModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao salvar cupom.'));
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleDeleteCoupon = async (coupon: Coupon) => {
    try {
      const { error } = await supabase.from('coupons').delete().eq('id', coupon.id);
      if (error) throw error;
      toast.success('Cupom removido.');
      await loadAll();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Erro ao remover cupom.'));
    }
  };

  const productColumns = React.useMemo<ColumnDef<Product, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Produto',
        cell: ({ row }) => {
          const p = row.original;
          const thumb = p.images?.[0];
          return (
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#E6DFD1] bg-[#FAF7F0] flex items-center justify-center">
                {thumb ? (
                  <img
                    src={thumb}
                    alt={p.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-[10px] text-[#8A9790]">Sem foto</span>
                )}
              </div>
              <div>
                <p className="font-medium text-[#18241E]">{p.name}</p>
                <p className="font-mono text-xs text-[#5C6B63]">
                  SKU {p.sku || '—'} · {p.categories?.name || 'Sem categoria'}
                </p>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'public_price',
        header: 'Preço público',
        cell: ({ row }) => (
          <span className="font-mono text-sm tabular-nums text-[#18241E]">
            {formatBRL(row.original.public_price)}
          </span>
        ),
      },
      {
        id: 'professional_price',
        header: 'Preço profissional',
        cell: ({ row }) => (
          <span className="font-mono text-sm tabular-nums text-[#163A2B] font-medium">
            {formatBRL(getProfPrice(row.original))}
          </span>
        ),
      },
      {
        accessorKey: 'stock',
        header: 'Estoque',
        cell: ({ row }) => (
          <span
            className={`font-mono text-sm tabular-nums ${
              row.original.stock <= 5 ? 'text-[#B45309] font-semibold' : 'text-[#18241E]'
            }`}
          >
            {formatNumber(row.original.stock)}
          </span>
        ),
      },
      {
        accessorKey: 'active',
        header: 'Status',
        cell: ({ row }) => (
          <StatusText status={row.original.active ? 'ativo' : 'inativo'} />
        ),
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openProductForm(row.original)}
            >
              <Edit2 className="h-3.5 w-3.5" />
              Editar
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#B91C1C]"
              onClick={() => void handleDeleteProduct(row.original)}
              aria-label="Excluir produto"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    [categories]
  );

  const categoryColumns = React.useMemo<ColumnDef<Category, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Nome',
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        accessorKey: 'slug',
        header: 'Slug',
        cell: ({ row }) => <span className="font-mono text-xs">{row.original.slug}</span>,
      },
      {
        accessorKey: 'sort_order',
        header: 'Ordem',
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums">{row.original.sort_order ?? 0}</span>
        ),
      },
      {
        accessorKey: 'active',
        header: 'Status',
        cell: ({ row }) => (
          <StatusText status={row.original.active !== false ? 'ativo' : 'inativo'} />
        ),
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openCategoryForm(row.original)}
            >
              <Edit2 className="h-3.5 w-3.5" />
              Editar
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#B91C1C]"
              onClick={() => void handleDeleteCategory(row.original)}
              aria-label="Excluir categoria"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const historyColumns = React.useMemo<ColumnDef<ProductPriceHistory, unknown>[]>(
    () => [
      {
        accessorKey: 'created_at',
        header: 'Data',
        cell: ({ row }) => (
          <span className="text-xs text-[#5C6B63] tabular-nums">
            {formatDateTime(row.original.created_at)}
          </span>
        ),
      },
      {
        accessorKey: 'products.name',
        header: 'Produto',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-[#18241E]">
              {row.original.products?.name || row.original.product_id}
            </p>
            {row.original.products?.sku && (
              <p className="font-mono text-xs text-[#5C6B63]">SKU {row.original.products.sku}</p>
            )}
          </div>
        ),
      },
      {
        id: 'public_change',
        header: 'Preço público',
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums">
            {formatBRL(row.original.old_public_price)} →{' '}
            <strong className="text-[#163A2B]">
              {formatBRL(row.original.new_public_price)}
            </strong>
          </span>
        ),
      },
      {
        id: 'prof_change',
        header: 'Preço profissional',
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums">
            {formatBRL(row.original.old_professional_price)} →{' '}
            <strong className="text-[#163A2B]">
              {formatBRL(row.original.new_professional_price)}
            </strong>
          </span>
        ),
      },
    ],
    []
  );

  const couponColumns = React.useMemo<ColumnDef<Coupon, unknown>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Código',
        cell: ({ row }) => (
          <span className="font-mono text-sm font-semibold text-[#163A2B]">
            {row.original.code}
          </span>
        ),
      },
      {
        id: 'discount',
        header: 'Desconto',
        cell: ({ row }) => (
          <span className="font-mono text-sm tabular-nums">
            {row.original.percent_off != null
              ? `${row.original.percent_off}%`
              : row.original.amount_off != null
              ? formatBRL(row.original.amount_off)
              : '—'}
          </span>
        ),
      },
      {
        accessorKey: 'valid_until',
        header: 'Validade',
        cell: ({ row }) => (
          <span className="text-xs text-[#5C6B63] tabular-nums">
            {formatDateTime(row.original.valid_until)}
          </span>
        ),
      },
      {
        id: 'uses',
        header: 'Usos',
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums">
            {row.original.uses_count ?? 0} / {row.original.max_uses ?? '∞'}
          </span>
        ),
      },
      {
        accessorKey: 'active',
        header: 'Status',
        cell: ({ row }) => (
          <StatusText status={row.original.active ? 'ativo' : 'inativo'} />
        ),
      },
      {
        id: 'actions',
        header: 'Ações',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openCouponForm(row.original)}
            >
              <Edit2 className="h-3.5 w-3.5" />
              Editar
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#B91C1C]"
              onClick={() => void handleDeleteCoupon(row.original)}
              aria-label="Excluir cupom"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const filteredHistory = React.useMemo(() => {
    if (!historyProductFilter) return priceHistory;
    return priceHistory.filter((h) => h.product_id === historyProductFilter);
  }, [priceHistory, historyProductFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Produtos & Catálogo"
        description="Gerencie produtos, preços públicos e profissionais, categorias, histórico automático e cupons."
        actions={
          <Button variant="outline" size="sm" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>
        }
      />

      <Tabs defaultValue="produtos">
        <TabsList>
          <TabsTrigger value="produtos">Produtos ({products.length})</TabsTrigger>
          <TabsTrigger value="categorias">Categorias ({categories.length})</TabsTrigger>
          <TabsTrigger value="historico">Histórico de preços</TabsTrigger>
          <TabsTrigger value="cupons">Cupons ({coupons.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="produtos">
          <DataTable
            data={products}
            columns={productColumns}
            loading={loading}
            csvFilename="hayye-produtos"
            csvColumns={[
              { header: 'SKU', accessor: (p) => p.sku },
              { header: 'Nome', accessor: (p) => p.name },
              { header: 'Categoria', accessor: (p) => p.categories?.name },
              { header: 'Preço Público', accessor: (p) => p.public_price },
              { header: 'Preço Profissional', accessor: (p) => getProfPrice(p) },
              { header: 'Estoque', accessor: (p) => p.stock },
              { header: 'Ativo', accessor: (p) => (p.active ? 'Sim' : 'Não') },
              { header: 'Comissionável', accessor: (p) => (p.commission_eligible ? 'Sim' : 'Não') },
            ]}
            searchPlaceholder="Buscar por nome, SKU..."
            toolbarExtra={
              <Button type="button" size="sm" onClick={() => openProductForm()}>
                <Plus className="h-3.5 w-3.5" />
                Novo produto
              </Button>
            }
          />
        </TabsContent>

        <TabsContent value="categorias">
          <DataTable
            data={categories}
            columns={categoryColumns}
            loading={loading}
            csvFilename="hayye-categorias"
            searchPlaceholder="Buscar categoria..."
            toolbarExtra={
              <Button type="button" size="sm" onClick={() => openCategoryForm()}>
                <Plus className="h-3.5 w-3.5" />
                Nova categoria
              </Button>
            }
          />
        </TabsContent>

        <TabsContent value="historico">
          <DataTable
            data={filteredHistory}
            columns={historyColumns}
            loading={loading}
            csvFilename="hayye-historico-precos"
            csvColumns={[
              { header: 'Data', accessor: (h) => formatDateTime(h.created_at) },
              { header: 'Produto', accessor: (h) => h.products?.name || h.product_id },
              { header: 'Público Anterior', accessor: (h) => h.old_public_price },
              { header: 'Público Novo', accessor: (h) => h.new_public_price },
              { header: 'Profissional Anterior', accessor: (h) => h.old_professional_price },
              { header: 'Profissional Novo', accessor: (h) => h.new_professional_price },
            ]}
            searchPlaceholder="Filtrar histórico..."
            emptyTitle="Sem alterações registradas"
            emptyDescription="O histórico de preços é gravado automaticamente pelo banco quando há alteração de valor."
            toolbarExtra={
              <SelectField
                value={historyProductFilter}
                onChange={(e) => setHistoryProductFilter(e.target.value)}
                className="w-[220px] text-xs"
              >
                <option value="">Todos os produtos</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </SelectField>
            }
          />
        </TabsContent>

        <TabsContent value="cupons">
          <DataTable
            data={coupons}
            columns={couponColumns}
            loading={loading}
            csvFilename="hayye-cupons"
            searchPlaceholder="Buscar código do cupom..."
            toolbarExtra={
              <Button type="button" size="sm" onClick={() => openCouponForm()}>
                <Plus className="h-3.5 w-3.5" />
                Novo cupom
              </Button>
            }
          />
        </TabsContent>
      </Tabs>

      {/* Product Modal */}
      <Dialog open={productModalOpen} onOpenChange={setProductModalOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editingProduct ? `Editar: ${editingProduct.name}` : 'Novo produto'}
            </DialogTitle>
            <DialogDescription>
              Preço público salvo em <code className="font-mono">products</code> e preço
              profissional sincronizado em <code className="font-mono">product_prices</code>.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveProduct} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="p-name">Nome *</Label>
                <Input
                  id="p-name"
                  required
                  value={pName}
                  onChange={(e) => {
                    setPName(e.target.value);
                    if (!editingProduct) setPSlug(slugify(e.target.value));
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-sku">SKU</Label>
                <Input
                  id="p-sku"
                  value={pSku}
                  onChange={(e) => setPSku(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="p-slug">Slug</Label>
                <Input
                  id="p-slug"
                  value={pSlug}
                  onChange={(e) => setPSlug(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-category">Categoria</Label>
                <SelectField
                  id="p-category"
                  value={pCategoryId}
                  onChange={(e) => setPCategoryId(e.target.value)}
                >
                  <option value="">Sem categoria</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </SelectField>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-badge">Selo (Badge)</Label>
                <Input
                  id="p-badge"
                  value={pBadge}
                  onChange={(e) => setPBadge(e.target.value)}
                  placeholder="Ex: Mais vendido"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 rounded-lg border border-[#E6DFD1] bg-[#FBF8F2] p-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="p-public-price">Preço público (R$) *</Label>
                <Input
                  id="p-public-price"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={pPublicPrice}
                  onChange={(e) => setPPublicPrice(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-prof-price">Preço profissional (R$) *</Label>
                <Input
                  id="p-prof-price"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={pProfPrice}
                  onChange={(e) => setPProfPrice(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-stock">Estoque *</Label>
                <Input
                  id="p-stock"
                  type="number"
                  step="1"
                  min="0"
                  required
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="p-description">Descrição</Label>
              <Textarea
                id="p-description"
                value={pDescription}
                onChange={(e) => setPDescription(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="p-ingredients">Ingredientes / Composição</Label>
                <Textarea
                  id="p-ingredients"
                  value={pIngredients}
                  onChange={(e) => setPIngredients(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-usage">Modo de uso</Label>
                <Textarea
                  id="p-usage"
                  value={pUsageInfo}
                  onChange={(e) => setPUsageInfo(e.target.value)}
                />
              </div>
            </div>

            {/* Images Upload */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Imagens (bucket product-images)</Label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E6DFD1] bg-white px-3 py-1.5 text-xs font-medium text-[#163A2B] hover:bg-[#FBF8F2]">
                  <ImagePlus className="h-3.5 w-3.5" />
                  {uploadingImage ? 'Enviando...' : 'Adicionar imagens'}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    disabled={uploadingImage}
                    onChange={(e) => void handleUploadProductImages(e)}
                  />
                </label>
              </div>
              {pImages.length > 0 && (
                <div className="flex flex-wrap gap-2.5">
                  {pImages.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative h-20 w-20 overflow-hidden rounded-lg border border-[#E6DFD1] bg-[#FAF7F0]"
                    >
                      <img
                        src={url}
                        alt={`Imagem ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute right-1 top-1 rounded-full bg-black/65 p-0.5 text-white hover:bg-black"
                        aria-label="Remover imagem"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Toggles */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 pt-2">
              <label className="flex items-center justify-between rounded-lg border border-[#EFEAE0] px-3 py-2 text-xs font-medium">
                Ativo
                <Switch checked={pActive} onCheckedChange={setPActive} />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-[#EFEAE0] px-3 py-2 text-xs font-medium">
                Destaque
                <Switch checked={pIsFeatured} onCheckedChange={setPIsFeatured} />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-[#EFEAE0] px-3 py-2 text-xs font-medium">
                Novidade
                <Switch checked={pIsNew} onCheckedChange={setPIsNew} />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-[#EFEAE0] px-3 py-2 text-xs font-medium">
                Comissionável
                <Switch
                  checked={pCommissionEligible}
                  onCheckedChange={setPCommissionEligible}
                />
              </label>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setProductModalOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={savingProduct}>
                {savingProduct ? 'Salvando...' : 'Salvar produto'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Category Modal */}
      <Dialog open={catModalOpen} onOpenChange={setCatModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCat ? 'Editar categoria' : 'Nova categoria'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveCategory} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="c-name">Nome *</Label>
              <Input
                id="c-name"
                required
                value={cName}
                onChange={(e) => {
                  setCName(e.target.value);
                  if (!editingCat) setCSlug(slugify(e.target.value));
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="c-slug">Slug</Label>
                <Input
                  id="c-slug"
                  value={cSlug}
                  onChange={(e) => setCSlug(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-order">Ordem</Label>
                <Input
                  id="c-order"
                  type="number"
                  value={cSortOrder}
                  onChange={(e) => setCSortOrder(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="c-desc">Descrição</Label>
              <Textarea
                id="c-desc"
                value={cDescription}
                onChange={(e) => setCDescription(e.target.value)}
              />
            </div>
            <label className="flex items-center justify-between rounded-lg border border-[#EFEAE0] px-3 py-2 text-xs font-medium">
              Categoria ativa
              <Switch checked={cActive} onCheckedChange={setCActive} />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCatModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={savingCat}>
                {savingCat ? 'Salvando...' : 'Salvar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Coupon Modal */}
      <Dialog open={couponModalOpen} onOpenChange={setCouponModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCoupon ? 'Editar cupom' : 'Novo cupom'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveCoupon} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cp-code">Código *</Label>
              <Input
                id="cp-code"
                required
                value={cpCode}
                onChange={(e) => setCpCode(e.target.value.toUpperCase())}
                placeholder="EX: HAYYE10"
                className="font-mono uppercase"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cp-percent">Desconto (%)</Label>
                <Input
                  id="cp-percent"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={cpPercentOff}
                  onChange={(e) => setCpPercentOff(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-amount">Desconto fixo (R$)</Label>
                <Input
                  id="cp-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={cpAmountOff}
                  onChange={(e) => setCpAmountOff(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cp-valid">Válido até</Label>
                <Input
                  id="cp-valid"
                  type="datetime-local"
                  value={cpValidUntil}
                  onChange={(e) => setCpValidUntil(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-max">Limite de usos</Label>
                <Input
                  id="cp-max"
                  type="number"
                  min="1"
                  value={cpMaxUses}
                  onChange={(e) => setCpMaxUses(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>
            <label className="flex items-center justify-between rounded-lg border border-[#EFEAE0] px-3 py-2 text-xs font-medium">
              Cupom ativo
              <Switch checked={cpActive} onCheckedChange={setCpActive} />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCouponModalOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={savingCoupon}>
                {savingCoupon ? 'Salvando...' : 'Salvar cupom'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
