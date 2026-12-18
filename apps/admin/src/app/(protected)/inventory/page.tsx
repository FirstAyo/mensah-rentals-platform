import { InventoryList } from '@/components/inventory-list';
import { requireStaffPermission } from '@/lib/auth-server';

export default async function InventoryPage() {
  const user = await requireStaffPermission('inventory.view');
  return (
    <InventoryList
      canAdjust={user.permissionKeys.includes('inventory.adjust')}
      canViewQuantity={user.permissionKeys.includes('inventory.quantity.view')}
      canExport={
        user.roles.some(
          ({ name }) => name === 'SUPER_ADMIN' || name === 'ADMIN',
        ) &&
        user.permissionKeys.includes('inventory.export') &&
        user.permissionKeys.includes('inventory.quantity.view')
      }
    />
  );
}
