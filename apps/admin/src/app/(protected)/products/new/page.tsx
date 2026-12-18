import { CatalogueForm } from '@/components/catalogue-form';
import { requireStaffPermission } from '@/lib/auth-server';
export default async function NewProductPage() {
  const actor = await requireStaffPermission('product.create');
  return (
    <>
      <h1 className="mb-6 text-3xl font-semibold">Create product</h1>
      <CatalogueForm
        resource="products"
        canManagePricing={[
          'product.pricing.view',
          'product.pricing.manage',
        ].every((permission) => actor.permissionKeys.includes(permission))}
      />
    </>
  );
}
