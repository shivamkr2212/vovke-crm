import Alert from '@mui/material/Alert';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { Label } from '@/src/components/label';
import { DataTable, Kv, LinkButton, Mono, Panel, Stat, TextLink } from '@/src/components/ui';
import { adminGet } from '@/src/lib/api';
import { decimal, number, percent, rupees } from '@/src/lib/format';
import { paths } from '@/src/layout/paths';
import type { Categories, ShelfMeasure } from '@/src/lib/types';

import {
  AddCategoryButton,
  AddDepartmentButton,
  CategoryOrderActions,
  CategoryRowActions,
  DepartmentOrderActions,
  DepartmentRowActions,
  MoveItemsForm,
  StarterTreeButton,
  SubcategoryForm,
  SubcategoryOrderActions,
  SubcategoryRowActions,
} from './category-forms';

/** The page's filter for shelves under no department — "More" in the app. */
export const UNPLACED = 'more';

/** "+3 listed from other shelves" under an item count, when any are. */
function alsoListedLine(count: number) {
  if (count === 0) return null;
  return (
    <Typography variant="caption" sx={{ color: 'text.disabled' }}>
      +{number(count)} listed from elsewhere
    </Typography>
  );
}

/** The two columns every shelf row carries, whether it is a category or a subcategory. */
function stockCell(shelf: ShelfMeasure) {
  return (
    <Stack spacing={0.25} sx={{ textAlign: 'right' }}>
      <Typography variant="body2">{number(shelf.onHandUnits)}</Typography>
      <Typography variant="caption" sx={{ color: 'text.disabled' }}>
        {rupees(shelf.stockValue, true)}
        {shelf.outOfStock > 0 ? ` · ${number(shelf.outOfStock)} out` : ''}
        {shelf.lowStock > 0 ? ` · ${number(shelf.lowStock)} low` : ''}
      </Typography>
    </Stack>
  );
}

function soldCell(shelf: ShelfMeasure) {
  return (
    <Stack spacing={0.25} sx={{ textAlign: 'right' }}>
      <Typography variant="body2">{number(shelf.unitsSold)}</Typography>
      <Typography variant="caption" sx={{ color: 'text.disabled' }}>
        {rupees(shelf.goodsSold, true)}
        {shelf.coinsUsed > 0 ? ` · ${number(shelf.coinsUsed)} coins` : ''}
      </Typography>
    </Stack>
  );
}

/**
 * The shelves, and everything that can be done to them.
 *
 * Both halves of "category" are editable here now, and they are still not
 * the same kind of thing — which is what the two kinds of write are careful
 * about:
 *
 *   - **A shelf is a row**, keyed by the slug every item carries. The name
 *     and the icon are what a member sees and are changed freely; the slug
 *     is typed once. Deleting one means saying where its items go.
 *   - **A subcategory is a name on the item.** The shelf lists them so the
 *     item form can offer a dropdown — which is what stops "T-Shirts"
 *     sitting beside "T-shirts" — but the item carries the string, so a
 *     rename is a write across every item that holds it.
 *
 * `wanted` is the column with no equivalent in a sales report: saves plus
 * basket units. Sales can only ever show what was in stock.
 */
export async function CategoriesView({ department: only = '' }: { department?: string }) {
  const categories = await adminGet<Categories>('/admin/shop/categories');
  const { data, totals, icons, departments, unplaced } = categories;

  // The page can be narrowed to one department (D-127): with the standard
  // structure loaded there are twenty-odd shelves, and somebody arranging
  // Women's has no use for Cricket's subcategories.
  const chosen = departments.find(entry => entry.department === only) ?? null;
  const shown =
    only === UNPLACED
      ? data.filter(shelf => shelf.department === null)
      : chosen
        ? data.filter(shelf => shelf.department === chosen.department)
        : data;
  const siblingsOf = (department: string | null) => data.filter(shelf => shelf.department === department);

  const widest = shown.reduce((best, entry) => (entry.goodsSold > best.goodsSold ? entry : best), shown[0]);
  const filterHref = (value: string) => (value ? `${paths.dashboard.categories}?department=${value}` : paths.dashboard.categories);

  return (
    <Stack spacing={3}>
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', flexWrap: 'wrap', gap: 1 }}>
        <StarterTreeButton />
        <AddDepartmentButton icons={icons} />
        <AddCategoryButton icons={icons} departments={departments} department={chosen?.department ?? null} />
      </Stack>

      {departments.length === 0 && (
        <Alert severity="info" variant="outlined">
          The shop has no departments yet, so the app shows the shelves in one flat row. Press <b>Load the standard
          structure</b> for Men · Women · Kids · Sports with their shelves and subcategories (it adds only what is
          missing), then file products onto them.
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Items"
            value={number(totals.items)}
            icon="solar:box-bold-duotone"
            goodDirection="none"
            hint={`${number(totals.active)} on the shelf · ${number(totals.retired)} retired`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Stock on the shelf"
            value={rupees(totals.stockValue, true)}
            icon="solar:safe-square-bold-duotone"
            goodDirection="none"
            hint={`${number(totals.onHandUnits)} units at selling price`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Sold"
            value={rupees(totals.goodsSold, true)}
            icon="solar:cart-check-bold-duotone"
            goodDirection="up"
            hint={`${number(totals.unitsSold)} units · ${number(totals.coinsUsed)} coins taken`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Wanted, not bought"
            value={number(totals.wanted)}
            icon="solar:heart-bold-duotone"
            goodDirection="none"
            hint="saves plus basket units"
          />
        </Grid>
      </Grid>

      {departments.length > 0 && (
        <Panel
          title={`${number(departments.length)} department${departments.length === 1 ? '' : 's'}`}
          subtitle="The tabs across the top of the app's shop: Department › Shelf › Subcategory"
          note="Top to bottom here is left to right in the app. A department counts every product listed on any of its shelves, once — a tee filed on Men › Clothing and also shown on Women › Clothing counts under both. A department shows in the app only while something is listed under it, so the standard structure's empty shelves stay out of sight until products are filed on them."
          dense
        >
          <DataTable
            columns={[
              { label: 'Order', width: 120 },
              { label: 'Department' },
              { label: 'Shelves', align: 'right' },
              { label: 'Products', align: 'right' },
              { label: 'Stock', align: 'right' },
              { label: 'Sold', align: 'right' },
              { label: 'Wanted', align: 'right' },
              { label: '', align: 'right', width: 140 },
            ]}
            rows={[
              ...departments.map((department, index) => ({
                key: department.department,
                tone: department.items === 0 ? ('danger' as const) : ('default' as const),
                cells: [
                  <Stack key="order" direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                    <Typography variant="subtitle2" sx={{ minWidth: 20 }}>
                      {index + 1}
                    </Typography>
                    <DepartmentOrderActions
                      department={department}
                      first={index === 0}
                      last={index === departments.length - 1}
                    />
                  </Stack>,
                  <Stack key="name" spacing={0.25}>
                    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 0.5 }}>
                      <TextLink
                        href={{ pathname: paths.dashboard.categories, query: { department: department.department } }}
                        variant="subtitle2"
                      >
                        {department.name}
                      </TextLink>
                      <Label color="default" variant="soft">
                        {department.icon}
                      </Label>
                      {!department.departmentActive && (
                        <Label color="error" variant="soft">
                          off the app
                        </Label>
                      )}
                      {department.departmentActive && department.items === 0 && (
                        <Label color="warning" variant="soft">
                          hidden — nothing listed
                        </Label>
                      )}
                    </Stack>
                    <Mono>{department.department}</Mono>
                  </Stack>,
                  <Typography key="shelves" variant="body2" sx={{ textAlign: 'right' }}>
                    {number(department.shelves.length)}
                  </Typography>,
                  <Typography key="items" variant="body2" sx={{ textAlign: 'right' }}>
                    {number(department.items)}
                  </Typography>,
                  stockCell(department),
                  soldCell(department),
                  <Typography key="wanted" variant="body2" sx={{ textAlign: 'right' }}>
                    {number(department.wanted)}
                  </Typography>,
                  <DepartmentRowActions
                    key="actions"
                    department={department}
                    others={departments.filter(other => other.department !== department.department)}
                    icons={icons}
                    departments={departments}
                  />,
                ],
              })),
              ...(unplaced.length > 0
                ? [
                    {
                      key: UNPLACED,
                      tone: 'danger' as const,
                      cells: [
                        <Typography key="order" variant="caption" sx={{ color: 'text.disabled' }}>
                          —
                        </Typography>,
                        <Stack key="name" spacing={0.25}>
                          <TextLink
                            href={{ pathname: paths.dashboard.categories, query: { department: UNPLACED } }}
                            variant="subtitle2"
                          >
                            No department
                          </TextLink>
                          <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                            the app lists these under “More” — give each a department from its pencil
                          </Typography>
                        </Stack>,
                        <Typography key="shelves" variant="body2" sx={{ textAlign: 'right' }}>
                          {number(unplaced.length)}
                        </Typography>,
                        ...['items', 'stock', 'sold', 'wanted', 'actions'].map(key => (
                          <Typography key={key} variant="caption" sx={{ color: 'text.disabled', textAlign: 'right' }}>
                            —
                          </Typography>
                        )),
                      ],
                    },
                  ]
                : []),
            ]}
            empty="No departments yet."
          />
        </Panel>
      )}

      {departments.length > 0 && (
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
          {[
            { value: '', label: `All (${data.length})` },
            ...departments.map(entry => ({
              value: entry.department,
              label: `${entry.name} (${siblingsOf(entry.department).length})`,
            })),
            ...(unplaced.length > 0 ? [{ value: UNPLACED, label: `No department (${unplaced.length})` }] : []),
          ].map(entry => (
            <LinkButton
              key={entry.value || 'all'}
              href={filterHref(entry.value)}
              size="small"
              variant={entry.value === (chosen?.department ?? (only === UNPLACED ? UNPLACED : '')) ? 'contained' : 'outlined'}
              color={entry.value === (chosen?.department ?? (only === UNPLACED ? UNPLACED : '')) ? 'primary' : 'inherit'}
            >
              {entry.label}
            </LinkButton>
          ))}
        </Stack>
      )}

      <Panel
        title={`${number(shown.length)} shel${shown.length === 1 ? 'f' : 'ves'}${chosen ? ` under ${chosen.name}` : only === UNPLACED ? ' under no department' : ''}`}
        subtitle={widest ? `${widest.path} has sold the most` : undefined}
        action={<AddCategoryButton icons={icons} departments={departments} department={chosen?.department ?? null} />}
        note="Top to bottom within a department is left to right in the app — the chips, the tile grid and the All Categories page follow it. The arrows move a shelf one place among its own department's shelves. A shelf added here is live on the app's next fetch: the server sends its name, icon and photo, so a phone installed last month draws one added this afternoon. The slug is what every item carries, which is why it cannot be changed afterwards — use men-clothing rather than clothing, since Women and Kids have a Clothing too."
        dense
      >
        <DataTable
          columns={[
            { label: 'Order', width: 120 },
            { label: 'Shelf' },
            { label: 'Items', align: 'right' },
            { label: 'Stock', align: 'right' },
            { label: 'Sold', align: 'right' },
            { label: 'Wanted', align: 'right' },
            { label: 'Rating', align: 'right' },
            { label: '', align: 'right', width: 140 },
          ]}
          rows={shown.map(shelf => {
            // The list is already in the order the app draws, so a row's
            // place among its own department's shelves is the position.
            const siblings = siblingsOf(shelf.department);
            const index = siblings.findIndex(other => other.category === shelf.category);
            return {
            key: shelf.category,
            tone: shelf.items + shelf.alsoListed === 0 ? ('danger' as const) : ('default' as const),
            cells: [
              <Stack key="order" direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                <Typography variant="subtitle2" sx={{ minWidth: 20 }}>
                  {index + 1}
                </Typography>
                <CategoryOrderActions
                  shelf={shelf}
                  first={index === 0}
                  last={index === siblings.length - 1}
                />
              </Stack>,
              <Stack key="name" spacing={0.25}>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 0.5 }}>
                  <TextLink
                    href={{ pathname: paths.dashboard.catalogue, query: { category: shelf.category } }}
                    variant="subtitle2"
                  >
                    {shelf.path}
                  </TextLink>
                  <Label color="default" variant="soft">
                    {shelf.icon}
                  </Label>
                  {shelf.imageUrl && (
                    <Label color="info" variant="soft">
                      photo
                    </Label>
                  )}
                  {!shelf.shelfActive && (
                    <Label color="error" variant="soft">
                      off the app
                    </Label>
                  )}
                </Stack>
                <Mono>{shelf.category}</Mono>
                <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                  {shelf.subcategories.length} subcategor{shelf.subcategories.length === 1 ? 'y' : 'ies'}
                  {shelf.unfiled > 0 ? ` · ${number(shelf.unfiled)} unfiled` : ''}
                </Typography>
              </Stack>,
              <Stack key="items" spacing={0.25} sx={{ textAlign: 'right' }}>
                <Typography variant="body2">{number(shelf.items)}</Typography>
                {shelf.retired > 0 && (
                  <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                    {number(shelf.retired)} retired
                  </Typography>
                )}
                {alsoListedLine(shelf.alsoListed)}
              </Stack>,
              stockCell(shelf),
              soldCell(shelf),
              <Typography key="wanted" variant="body2" sx={{ textAlign: 'right' }}>
                {number(shelf.wanted)}
              </Typography>,
              <Stack key="rating" spacing={0.25} sx={{ textAlign: 'right' }}>
                <Typography variant="body2">{shelf.rating.count > 0 ? decimal(shelf.rating.average, 1) : '—'}</Typography>
                <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                  {number(shelf.rating.count)} review(s)
                </Typography>
              </Stack>,
              <CategoryRowActions
                key="actions"
                shelf={shelf}
                others={data.filter(other => other.category !== shelf.category)}
                icons={icons}
                departments={departments}
              />,
            ],
            };
          })}
          empty={chosen ? `Nothing under ${chosen.name} yet — the + above adds a shelf.` : 'No shelves yet — add the first one.'}
        />
      </Panel>

      {shown.map(shelf => (
        <Panel
          key={shelf.category}
          title={shelf.path}
          subtitle={`${number(shelf.items)} item(s) · ${number(shelf.subcategories.length)} subcategor${shelf.subcategories.length === 1 ? 'y' : 'ies'}`}
          action={
            <CategoryRowActions
              shelf={shelf}
              others={data.filter(other => other.category !== shelf.category)}
              icons={icons}
              departments={departments}
            />
          }
          dense
        >
          <DataTable
            columns={[
              { label: 'Order', width: 120 },
              { label: 'Subcategory' },
              { label: 'Items', align: 'right' },
              { label: 'Stock', align: 'right' },
              { label: 'Sold', align: 'right' },
              { label: 'Wanted', align: 'right' },
              { label: '', align: 'right', width: 110 },
            ]}
            rows={[
              ...shelf.subcategories.map((sub, index) => ({
                key: `${shelf.category}:${sub.name}`,
                cells: [
                  <Stack key="order" direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                    <Typography variant="subtitle2" sx={{ minWidth: 20 }}>
                      {index + 1}
                    </Typography>
                    <SubcategoryOrderActions
                      category={shelf.category}
                      name={sub.name}
                      first={index === 0}
                      last={index === shelf.subcategories.length - 1}
                    />
                  </Stack>,
                  <Stack key="name" spacing={0.25}>
                    <Typography variant="subtitle2">{sub.name}</Typography>
                    <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                      {!sub.subActive && (
                        <Label color="error" variant="soft">
                          off the app
                        </Label>
                      )}
                      {sub.retired > 0 && (
                        <Label color="default" variant="soft">
                          {number(sub.retired)} retired
                        </Label>
                      )}
                    </Stack>
                  </Stack>,
                  <Stack key="items" spacing={0.25} sx={{ textAlign: 'right' }}>
                    <Typography variant="body2">{number(sub.items)}</Typography>
                    {alsoListedLine(sub.alsoListed)}
                  </Stack>,
                  stockCell(sub),
                  soldCell(sub),
                  <Typography key="wanted" variant="body2" sx={{ textAlign: 'right' }}>
                    {number(sub.wanted)}
                  </Typography>,
                  <SubcategoryRowActions
                    key="actions"
                    category={shelf.category}
                    categoryName={shelf.path}
                    sub={sub}
                    siblings={shelf.subcategories}
                  />,
                ],
              })),
              ...(shelf.unfiled > 0
                ? [
                    {
                      key: `${shelf.category}:unfiled`,
                      tone: 'danger' as const,
                      cells: [
                        // Not a row of the list, so it has no place in it.
                        <Typography key="order" variant="caption" sx={{ color: 'text.disabled' }}>
                          —
                        </Typography>,
                        <Typography key="name" variant="subtitle2" sx={{ color: 'text.secondary' }}>
                          no subcategory
                        </Typography>,
                        <Typography key="items" variant="body2" sx={{ textAlign: 'right' }}>
                          {number(shelf.unfiled)}
                        </Typography>,
                        <Typography key="stock" variant="caption" sx={{ color: 'text.disabled', textAlign: 'right' }}>
                          —
                        </Typography>,
                        <Typography key="sold" variant="caption" sx={{ color: 'text.disabled', textAlign: 'right' }}>
                          —
                        </Typography>,
                        <Typography key="wanted" variant="caption" sx={{ color: 'text.disabled', textAlign: 'right' }}>
                          —
                        </Typography>,
                        <Typography key="actions" variant="caption" sx={{ color: 'text.disabled', textAlign: 'right' }}>
                          —
                        </Typography>,
                      ],
                    },
                  ]
                : []),
            ]}
            empty="Nothing is filed under a subcategory here — the + above adds one."
          />
        </Panel>
      ))}

      <Panel
        title="Rename or merge a subcategory"
        subtitle="Across every item that holds it"
        note="The pencil on a subcategory row does the same thing. This one also reaches a name no shelf lists — an item filed by hand, or a row imported from somewhere else. A basket and a placed order are both untouched: a basket keys on the item's slug, and an order carries its own snapshot of what was bought."
      >
        <SubcategoryForm
          categories={data.map(shelf => ({
            category: shelf.category,
            path: shelf.path,
            subcategories: shelf.subcategories.map(sub => ({ name: sub.name, items: sub.items })),
          }))}
        />
      </Panel>

      <Panel title="Move items onto another shelf" subtitle="Up to a hundred at a time, in one audit row">
        <MoveItemsForm categories={data} />
      </Panel>

      <Panel title="How a shelf reaches the app" subtitle="And what is fixed once it exists">
        <Kv
          items={[
            {
              label: 'The tree',
              value: departments.length > 0 ? departments.map(entry => entry.name).join(' · ') : 'no departments — one flat row',
              hint: 'Department › Shelf › Subcategory, e.g. Men › Clothing › T-shirts',
            },
            {
              label: 'Where they live',
              value: 'shop_departments and shop_categories — collections, not a contract',
              hint: 'the app is sent each one’s label, icon and photo, so one added here needs no release',
            },
            {
              label: 'One product, several places',
              value: 'a product is filed on one shelf and may also be shown on up to ten others',
              hint: '“Also show in” on the product form, or the Also show in column of a sheet',
            },
            {
              label: 'Fixed once created',
              value: 'the slug — every item, filter link and saved search carries it',
              hint: 'the name is what a member reads and may be changed at any time',
            },
            {
              label: 'Off the app',
              value: 'retiring a shelf hides it and leaves every item where it is',
              hint: 'deleting one has to say which shelf its items move to',
            },
            {
              label: 'Share of the shelf',
              value: data
                .filter(shelf => shelf.items > 0)
                .map(shelf => `${shelf.path} ${percent(shelf.items / Math.max(1, totals.items), 0)}`)
                .join(' · '),
            },
          ]}
        />
      </Panel>
    </Stack>
  );
}
