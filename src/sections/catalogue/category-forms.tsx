'use client';

import { useActionState, useState } from 'react';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Grid from '@mui/material/Grid';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';

import { Iconify } from '@/src/components/iconify/iconify';
// Straight from the module rather than the `components/ui` barrel: the
// barrel also exports `ApiErrorNotice`, which imports `lib/api` and so
// `server-only` — and pulling that into a client component fails the build.
import { DialogButton, DialogIconButton } from '@/src/components/ui/dialog-button';
import { slugify } from '@/src/lib/slug';
import type { ShopCategory, ShopDepartment, ShopSubcategory } from '@/src/lib/types';

import {
  applyStarterTree,
  createCategory,
  createDepartment,
  createSubcategory,
  deleteCategory,
  deleteDepartment,
  deleteSubcategory,
  moveItems,
  renameSubcategory,
  reorderCategory,
  reorderDepartment,
  reorderSubcategory,
  updateCategory,
  updateDepartment,
  updateSubcategory,
  type CategoryActionState,
} from './category-actions';

/** The answer an action came back with, in the same place in every form. */
function Said({ state }: { state: CategoryActionState }) {
  return (
    <>
      {state.ok && (
        <Alert severity="success" variant="outlined">
          {state.ok}
        </Alert>
      )}
      {state.error && (
        <Alert severity="error" variant="outlined">
          {state.error}
        </Alert>
      )}
    </>
  );
}

/** `shirt` → `Shirt`: the icon keys are single words, so this is the whole of it. */
const iconLabel = (icon: string): string => icon.charAt(0).toUpperCase() + icon.slice(1);

/** Which department a shelf hangs under. Empty is a real answer: the app lists it under "More". */
function DepartmentSelect({
  departments,
  defaultValue,
  disabled,
}: {
  departments: ShopDepartment[];
  defaultValue: string | null;
  disabled?: boolean;
}) {
  return (
    <TextField
      select
      name="department"
      label="Department"
      size="small"
      fullWidth
      defaultValue={defaultValue ?? ''}
      disabled={disabled}
      helperText="Men, Women, Kids, Sports — the tab it shows under"
    >
      <MenuItem value="">— none (shows under More) —</MenuItem>
      {departments.map(entry => (
        <MenuItem key={entry.department} value={entry.department}>
          {entry.name}
          {entry.departmentActive ? '' : ' (off the app)'}
        </MenuItem>
      ))}
    </TextField>
  );
}

/**
 * The photo on a tile: an image's name from the Images page, or a full
 * address. The server turns a name into the address and refuses one the
 * library does not have, so a typo is said here rather than drawn as a
 * broken tile.
 */
function TileImageField({ defaultValue, disabled }: { defaultValue: string; disabled?: boolean }) {
  return (
    <TextField
      name="imageUrl"
      label="Tile photo"
      size="small"
      fullWidth
      defaultValue={defaultValue}
      disabled={disabled}
      helperText="An image name from Images (e.g. men-clothing) or a full https:// address — empty draws the icon"
    />
  );
}

/**
 * A shelf, new or being rewritten.
 *
 * The slug is the only field that behaves differently between the two: it
 * is what every item carries, so it is typed once and then fixed. The form
 * derives it from the name as it is typed — which is what somebody adding
 * "Yoga & Pilates" expects — and still lets it be overridden, because the
 * derived one is occasionally not the one the links should carry.
 */
export function CategoryForm({
  shelf,
  icons,
  departments,
  department,
}: {
  shelf?: ShopCategory;
  icons: string[];
  departments: ShopDepartment[];
  /** The department a new shelf starts under — the one whose + was pressed. */
  department?: string | null;
}) {
  const [state, action, pending] = useActionState<CategoryActionState, FormData>(
    shelf ? updateCategory : createCategory,
    {},
  );
  const [name, setName] = useState(shelf?.name ?? '');
  const [slug, setSlug] = useState(shelf?.category ?? '');
  // Once somebody types a slug it is theirs: the name stops writing it.
  const [slugTyped, setSlugTyped] = useState(Boolean(shelf));

  const derived = slugTyped ? slug : slugify(name);

  return (
    <Stack component="form" action={action} spacing={2} sx={{ pt: 1 }}>
      <Said state={state} />

      {/* An unchecked switch submits nothing: the hidden `off` is what lets a shelf be retired. */}
      <input type="hidden" name="active" value="off" />
      {shelf && <input type="hidden" name="slug" value={shelf.category} />}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 7 }}>
          <TextField
            name="name"
            label="Name"
            size="small"
            fullWidth
            required
            value={name}
            onChange={event => setName(event.target.value)}
            disabled={pending}
            helperText="What a member reads on the chip and the tile"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 5 }}>
          <TextField
            {...(shelf ? {} : { name: 'slug' })}
            label="Slug"
            size="small"
            fullWidth
            value={derived}
            onChange={event => {
              setSlugTyped(true);
              setSlug(event.target.value);
            }}
            disabled={pending || Boolean(shelf)}
            helperText={
              shelf
                ? 'Fixed: every item carries it'
                : 'Written from the name; lowercase-with-hyphens — men-clothing, not clothing, when Women has one too'
            }
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <DepartmentSelect
            departments={departments}
            defaultValue={shelf ? shelf.department : (department ?? departments[0]?.department ?? null)}
            disabled={pending}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            select
            name="icon"
            label="Icon"
            size="small"
            fullWidth
            defaultValue={shelf?.icon ?? 'category'}
            disabled={pending}
            helperText="Drawn where there is no photo"
          >
            {icons.map(icon => (
              <MenuItem key={icon} value={icon}>
                {iconLabel(icon)}
              </MenuItem>
            ))}
          </TextField>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <TextField
            name="sort"
            label="Order"
            type="number"
            size="small"
            fullWidth
            defaultValue={shelf?.sort ?? ''}
            disabled={pending}
            helperText="Smallest first"
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <FormControlLabel
            control={<Switch name="active" defaultChecked={shelf?.shelfActive ?? true} disabled={pending} />}
            label={<Typography variant="body2">On the app</Typography>}
          />
        </Grid>

        <Grid size={12}>
          <TileImageField defaultValue={shelf?.imageUrl ?? ''} disabled={pending} />
        </Grid>
        <Grid size={12}>
          <TextField
            name="description"
            label="Description"
            size="small"
            fullWidth
            defaultValue={shelf?.description ?? ''}
            disabled={pending}
            helperText="For the panel; the app shows the name alone"
          />
        </Grid>
        <Grid size={12}>
          <TextField name="note" label="Note" size="small" fullWidth disabled={pending} helperText="Audit row" />
        </Grid>
      </Grid>

      <Box>
        <Button type="submit" variant="contained" loading={pending} startIcon={<Iconify icon="solar:diskette-bold-duotone" />}>
          {shelf ? 'Save the shelf' : 'Add the shelf'}
        </Button>
      </Box>
    </Stack>
  );
}

/**
 * Deleting a shelf, which is really a question about its items.
 *
 * An item whose `category` names a shelf that has gone is an item no filter
 * finds and no tile counts, so the API refuses this while anything is on it
 * and nothing says where those go. Retiring it instead — the switch on the
 * form above — takes it off the app and leaves every item where it is.
 */
export function CategoryDelete({ shelf, others }: { shelf: ShopCategory; others: ShopCategory[] }) {
  const [state, action, pending] = useActionState<CategoryActionState, FormData>(deleteCategory, {});

  return (
    <Stack component="form" action={action} spacing={2} sx={{ pt: 1 }}>
      <Said state={state} />
      <input type="hidden" name="slug" value={shelf.category} />

      {shelf.items > 0 ? (
        <Alert severity="info" variant="outlined">
          {shelf.items} item(s) are on {shelf.name}. Say which shelf they move to — they arrive unfiled, because the
          subcategory each one is under belongs to this shelf.
        </Alert>
      ) : (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Nothing is on {shelf.name}, so it can go. Its subcategories go with it.
        </Typography>
      )}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            select
            name="moveTo"
            label="Move its items to"
            size="small"
            fullWidth
            defaultValue=""
            required={shelf.items > 0}
            disabled={pending || others.length === 0}
            helperText={shelf.items > 0 ? 'Required while items are on it' : 'Nothing to move'}
          >
            <MenuItem value="">— nowhere —</MenuItem>
            {others.map(other => (
              <MenuItem key={other.category} value={other.category}>
                {other.path} ({other.items})
              </MenuItem>
            ))}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            name="confirm"
            label={`Type ${shelf.category}`}
            size="small"
            fullWidth
            disabled={pending}
            helperText="This cannot be undone"
          />
        </Grid>
        <Grid size={12}>
          <TextField name="note" label="Note" size="small" fullWidth disabled={pending} helperText="Audit row" />
        </Grid>
      </Grid>

      <Box>
        <Button
          type="submit"
          color="error"
          variant="outlined"
          loading={pending}
          startIcon={<Iconify icon="solar:trash-bin-trash-bold-duotone" />}
        >
          Delete the shelf
        </Button>
      </Box>
    </Stack>
  );
}

/**
 * A subcategory, new or being renamed.
 *
 * Renaming writes the new name across every item filed under the old one,
 * and renaming onto a name the shelf already has is how two are merged —
 * which is the fix for "T-Shirts" beside "T-shirts", two shelves to a
 * member and one typo to everybody else.
 */
export function SubcategoryEditForm({
  category,
  categoryName,
  sub,
}: {
  category: string;
  categoryName: string;
  sub?: ShopSubcategory;
}) {
  const [state, action, pending] = useActionState<CategoryActionState, FormData>(
    sub ? updateSubcategory : createSubcategory,
    {},
  );

  return (
    <Stack component="form" action={action} spacing={2} sx={{ pt: 1 }}>
      <Said state={state} />

      <input type="hidden" name="category" value={category} />
      {sub && <input type="hidden" name="from" value={sub.name} />}
      {sub && <input type="hidden" name="active" value="off" />}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: sub ? 6 : 8 }}>
          <TextField
            name="name"
            label="Name"
            size="small"
            fullWidth
            required
            defaultValue={sub?.name ?? ''}
            disabled={pending}
            helperText={sub ? `A name ${categoryName} already has merges the two` : `Under ${categoryName}`}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <TextField
            name="sort"
            label="Order"
            type="number"
            size="small"
            fullWidth
            defaultValue={sub?.sort ?? ''}
            disabled={pending}
          />
        </Grid>
        {sub && (
          <Grid size={{ xs: 6, sm: 3 }}>
            <FormControlLabel
              control={<Switch name="active" defaultChecked={sub.subActive} disabled={pending} />}
              label={<Typography variant="body2">On the app</Typography>}
            />
          </Grid>
        )}
        <Grid size={12}>
          <TextField name="note" label="Note" size="small" fullWidth disabled={pending} helperText="Audit row" />
        </Grid>
      </Grid>

      <Box>
        <Button type="submit" variant="contained" loading={pending} startIcon={<Iconify icon="solar:diskette-bold-duotone" />}>
          {sub ? 'Save it' : 'Add it'}
        </Button>
      </Box>
    </Stack>
  );
}

/** Removing a subcategory: the only question is where its items are filed instead. */
export function SubcategoryDelete({
  category,
  categoryName,
  sub,
  siblings,
}: {
  category: string;
  categoryName: string;
  sub: ShopSubcategory;
  siblings: ShopSubcategory[];
}) {
  const [state, action, pending] = useActionState<CategoryActionState, FormData>(deleteSubcategory, {});

  return (
    <Stack component="form" action={action} spacing={2} sx={{ pt: 1 }}>
      <Said state={state} />
      <input type="hidden" name="category" value={category} />
      <input type="hidden" name="name" value={sub.name} />

      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {sub.items > 0
          ? `${sub.items} item(s) are filed under “${sub.name}” on ${categoryName}. They stay on the shelf — this only decides what they are filed under.`
          : `Nothing is filed under “${sub.name}”.`}
      </Typography>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            select
            name="reassignTo"
            label="File its items under"
            size="small"
            fullWidth
            defaultValue=""
            disabled={pending}
            helperText="Nothing leaves them unfiled, which is a perfectly ordinary item"
          >
            <MenuItem value="">— nothing —</MenuItem>
            {siblings
              .filter(other => other.name !== sub.name)
              .map(other => (
                <MenuItem key={other.name} value={other.name}>
                  {other.name} ({other.items})
                </MenuItem>
              ))}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField name="note" label="Note" size="small" fullWidth disabled={pending} helperText="Audit row" />
        </Grid>
      </Grid>

      <Box>
        <Button
          type="submit"
          color="error"
          variant="outlined"
          loading={pending}
          startIcon={<Iconify icon="solar:trash-bin-trash-bold-duotone" />}
        >
          Delete it
        </Button>
      </Box>
    </Stack>
  );
}

// ─── The buttons the shelf table hangs these on ────────────────────────────

/** The one on top of the page — or on a department's row, starting under it. */
export function AddCategoryButton({
  icons,
  departments,
  department,
  label = 'Add a shelf',
}: {
  icons: string[];
  departments: ShopDepartment[];
  department?: string | null;
  label?: string;
}) {
  return (
    <DialogButton
      label={label}
      icon="mingcute:add-line"
      variant="contained"
      color="primary"
      title="A new shelf"
      subtitle="The slug is what every item on it will carry, so it is typed once and then fixed."
    >
      <CategoryForm icons={icons} departments={departments} department={department} />
    </DialogButton>
  );
}

/** Rename, re-order, retire, delete — the four things a shelf row offers. */
/**
 * One nudge along the row, as a form so it works without JavaScript like
 * every other write in the panel.
 *
 * Disabled at the ends rather than hidden: a column of buttons that changes
 * width on the first and last row is harder to scan than one greyed button,
 * and the server treats a move off the end as a no-op anyway.
 */
function Nudge({
  action,
  fields,
  direction,
  disabled,
  what,
}: {
  action: (previous: CategoryActionState, form: FormData) => Promise<CategoryActionState>;
  fields: Record<string, string>;
  direction: 'up' | 'down';
  disabled: boolean;
  what: string;
}) {
  const [state, submit, pending] = useActionState<CategoryActionState, FormData>(action, {});
  const up = direction === 'up';

  return (
    <Tooltip title={state.error ?? `Move ${what} ${up ? 'up' : 'down'}`}>
      <Box component="form" action={submit} sx={{ display: 'inline-flex' }}>
        {Object.entries(fields).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <input type="hidden" name="direction" value={direction} />
        <IconButton
          type="submit"
          size="small"
          color={state.error ? 'error' : 'default'}
          disabled={disabled || pending}
          aria-label={`Move ${what} ${up ? 'up' : 'down'}`}
        >
          <Iconify icon={up ? 'eva:arrow-ios-upward-fill' : 'eva:arrow-ios-downward-fill'} />
        </IconButton>
      </Box>
    </Tooltip>
  );
}

/**
 * The two arrows that put a shelf where the operator wants it.
 *
 * The order has always been the operator's — `sort` is on the form and the
 * app draws by it — but setting it meant choosing a number, which is not how
 * anybody thinks about the order of four shelves. `first`/`last` come from
 * the row's own position in the list, which is already in that order.
 */
export function CategoryOrderActions({
  shelf,
  first,
  last,
}: {
  shelf: ShopCategory;
  first: boolean;
  last: boolean;
}) {
  return (
    <Stack direction="row" spacing={0} sx={{ alignItems: 'center' }}>
      <Nudge
        action={reorderCategory}
        fields={{ slug: shelf.category }}
        direction="up"
        disabled={first}
        what={shelf.name}
      />
      <Nudge
        action={reorderCategory}
        fields={{ slug: shelf.category }}
        direction="down"
        disabled={last}
        what={shelf.name}
      />
    </Stack>
  );
}

/** The same two arrows, for a name inside one shelf's list. */
export function SubcategoryOrderActions({
  category,
  name,
  first,
  last,
}: {
  category: string;
  name: string;
  first: boolean;
  last: boolean;
}) {
  return (
    <Stack direction="row" spacing={0} sx={{ alignItems: 'center' }}>
      <Nudge
        action={reorderSubcategory}
        fields={{ category, name }}
        direction="up"
        disabled={first}
        what={name}
      />
      <Nudge
        action={reorderSubcategory}
        fields={{ category, name }}
        direction="down"
        disabled={last}
        what={name}
      />
    </Stack>
  );
}

export function CategoryRowActions({
  shelf,
  others,
  icons,
  departments,
}: {
  shelf: ShopCategory;
  others: ShopCategory[];
  icons: string[];
  departments: ShopDepartment[];
}) {
  return (
    <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
      <DialogIconButton
        icon="solar:pen-bold-duotone"
        tooltip={`Edit ${shelf.path}`}
        title={shelf.path}
        subtitle={`The slug stays ${shelf.category} — every item carries it.`}
      >
        <CategoryForm shelf={shelf} icons={icons} departments={departments} />
      </DialogIconButton>
      <DialogIconButton
        icon="mingcute:add-line"
        tooltip={`Add a subcategory to ${shelf.path}`}
        color="primary"
        title={`A subcategory of ${shelf.path}`}
        subtitle="What the item form's second dropdown offers."
      >
        <SubcategoryEditForm category={shelf.category} categoryName={shelf.path} />
      </DialogIconButton>
      <DialogIconButton
        icon="solar:trash-bin-trash-bold-duotone"
        tooltip={`Delete ${shelf.path}`}
        color="error"
        title={`Delete ${shelf.path}`}
        subtitle="Retiring it instead leaves every item where it is."
      >
        <CategoryDelete shelf={shelf} others={others} />
      </DialogIconButton>
    </Stack>
  );
}

/** The same two on a subcategory row. */
export function SubcategoryRowActions({
  category,
  categoryName,
  sub,
  siblings,
}: {
  category: string;
  categoryName: string;
  sub: ShopSubcategory;
  siblings: ShopSubcategory[];
}) {
  return (
    <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
      <DialogIconButton
        icon="solar:pen-bold-duotone"
        tooltip={`Rename ${sub.name}`}
        title={sub.name}
        subtitle={`Under ${categoryName}. A rename is written across every item that holds it.`}
      >
        <SubcategoryEditForm category={category} categoryName={categoryName} sub={sub} />
      </DialogIconButton>
      <DialogIconButton
        icon="solar:trash-bin-trash-bold-duotone"
        tooltip={`Delete ${sub.name}`}
        color="error"
        title={`Delete ${sub.name}`}
        subtitle={`Its items stay on ${categoryName}.`}
      >
        <SubcategoryDelete category={category} categoryName={categoryName} sub={sub} siblings={siblings} />
      </DialogIconButton>
    </Stack>
  );
}

// ─── The two bulk writes ───────────────────────────────────────────────────

/**
 * Renaming a shelf's free text, and merging two of them.
 *
 * The row-level pencil above is the one to reach for. This one still earns
 * its place for the name no shelf lists — an item filed by hand, a row
 * imported from somewhere else — which is why the "from" is a dropdown of
 * what is actually on the items.
 */
export function SubcategoryForm({
  categories,
}: {
  categories: { category: string; path: string; subcategories: { name: string; items: number }[] }[];
}) {
  const [state, action, pending] = useActionState<CategoryActionState, FormData>(renameSubcategory, {});
  const [category, setCategory] = useState(categories[0]?.category ?? '');

  const names = categories.find(entry => entry.category === category)?.subcategories ?? [];

  return (
    <Stack component="form" action={action} spacing={2}>
      <Said state={state} />

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 3 }}>
          <TextField
            select
            name="category"
            label="Category"
            size="small"
            fullWidth
            value={category}
            onChange={event => setCategory(event.target.value)}
            disabled={pending}
          >
            {categories.map(entry => (
              <MenuItem key={entry.category} value={entry.category}>
                {entry.path}
              </MenuItem>
            ))}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 3 }}>
          <TextField
            select
            name="from"
            label="Rename"
            size="small"
            fullWidth
            defaultValue=""
            disabled={pending || names.length === 0}
            helperText={names.length === 0 ? 'Nothing filed under this one' : 'As it is typed now'}
          >
            {names.map(entry => (
              <MenuItem key={entry.name} value={entry.name}>
                {entry.name} ({entry.items})
              </MenuItem>
            ))}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 3 }}>
          <TextField
            name="to"
            label="To"
            size="small"
            fullWidth
            disabled={pending}
            helperText="An existing name merges them; empty unfiles them"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 3 }}>
          <TextField name="note" label="Note" size="small" fullWidth disabled={pending} helperText="Audit row" />
        </Grid>
      </Grid>

      <Box>
        <Button
          type="submit"
          variant="contained"
          loading={pending}
          startIcon={<Iconify icon="solar:text-field-focus-bold-duotone" />}
        >
          Rename across the items
        </Button>
      </Box>
    </Stack>
  );
}

/**
 * Moving items between shelves.
 *
 * Slugs pasted in rather than a picker: the list this is used from is a
 * filtered catalogue page, and copying a column of slugs out of it is both
 * faster and auditable — the audit row keeps each item's old shelf.
 */
export function MoveItemsForm({ categories }: { categories: ShopCategory[] }) {
  const [state, action, pending] = useActionState<CategoryActionState, FormData>(moveItems, {});
  const [category, setCategory] = useState(categories[0]?.category ?? '');

  const subcategories = categories.find(entry => entry.category === category)?.subcategories ?? [];

  return (
    <Stack component="form" action={action} spacing={2}>
      <Said state={state} />

      <input type="hidden" name="clearSubcategory" value="off" />

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField
            name="ids"
            label="Slugs"
            size="small"
            fullWidth
            multiline
            minRows={3}
            disabled={pending}
            helperText="One per line, or comma-separated — up to a hundred"
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Stack spacing={2}>
            <TextField
              select
              name="category"
              label="Move them to"
              size="small"
              fullWidth
              value={category}
              onChange={event => setCategory(event.target.value)}
              disabled={pending}
            >
              {categories.map(entry => (
                <MenuItem key={entry.category} value={entry.category}>
                  {entry.path}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              name="subcategory"
              label="Subcategory"
              size="small"
              fullWidth
              defaultValue=""
              disabled={pending}
              helperText="Empty leaves each item’s own as it is"
            >
              <MenuItem value="">— leave them as they are —</MenuItem>
              {subcategories.map(sub => (
                <MenuItem key={sub.name} value={sub.name}>
                  {sub.name} ({sub.items})
                </MenuItem>
              ))}
            </TextField>
            <FormControlLabel
              control={<Switch name="clearSubcategory" disabled={pending} />}
              label={<Typography variant="body2">Unfile them instead</Typography>}
            />
            <TextField name="note" label="Note" size="small" fullWidth disabled={pending} helperText="Audit row" />
          </Stack>
        </Grid>
      </Grid>

      <Box>
        <Button
          type="submit"
          variant="contained"
          loading={pending}
          startIcon={<Iconify icon="solar:arrow-right-bold-duotone" />}
        >
          Move them
        </Button>
      </Box>
    </Stack>
  );
}

// ─── The departments (D-127) ───────────────────────────────────────────────

/**
 * A department, new or being rewritten: Men, Women, Kids, Sports — the tabs
 * across the top of the app's shop. Like a shelf, its slug is typed once:
 * every shelf under it carries it.
 */
export function DepartmentForm({ department, icons }: { department?: ShopDepartment; icons: string[] }) {
  const [state, action, pending] = useActionState<CategoryActionState, FormData>(
    department ? updateDepartment : createDepartment,
    {},
  );
  const [name, setName] = useState(department?.name ?? '');
  const [slug, setSlug] = useState(department?.department ?? '');
  const [slugTyped, setSlugTyped] = useState(Boolean(department));
  const derived = slugTyped ? slug : slugify(name);

  return (
    <Stack component="form" action={action} spacing={2} sx={{ pt: 1 }}>
      <Said state={state} />

      <input type="hidden" name="active" value="off" />
      {department && <input type="hidden" name="slug" value={department.department} />}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 7 }}>
          <TextField
            name="name"
            label="Name"
            size="small"
            fullWidth
            required
            value={name}
            onChange={event => setName(event.target.value)}
            disabled={pending}
            helperText="The tab a member reads — Men, Women, Kids, Sports"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 5 }}>
          <TextField
            {...(department ? {} : { name: 'slug' })}
            label="Slug"
            size="small"
            fullWidth
            value={derived}
            onChange={event => {
              setSlugTyped(true);
              setSlug(event.target.value);
            }}
            disabled={pending || Boolean(department)}
            helperText={department ? 'Fixed: its shelves carry it' : 'Written from the name'}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            select
            name="icon"
            label="Icon"
            size="small"
            fullWidth
            defaultValue={department?.icon ?? 'category'}
            disabled={pending}
            helperText="Drawn where there is no photo"
          >
            {icons.map(icon => (
              <MenuItem key={icon} value={icon}>
                {iconLabel(icon)}
              </MenuItem>
            ))}
          </TextField>
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <TextField
            name="sort"
            label="Order"
            type="number"
            size="small"
            fullWidth
            defaultValue={department?.sort ?? ''}
            disabled={pending}
            helperText="Smallest first"
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 3 }}>
          <FormControlLabel
            control={<Switch name="active" defaultChecked={department?.departmentActive ?? true} disabled={pending} />}
            label={<Typography variant="body2">On the app</Typography>}
          />
        </Grid>
        <Grid size={12}>
          <TileImageField defaultValue={department?.imageUrl ?? ''} disabled={pending} />
        </Grid>
        <Grid size={12}>
          <TextField
            name="description"
            label="Description"
            size="small"
            fullWidth
            defaultValue={department?.description ?? ''}
            disabled={pending}
            helperText="For the panel"
          />
        </Grid>
        <Grid size={12}>
          <TextField name="note" label="Note" size="small" fullWidth disabled={pending} helperText="Audit row" />
        </Grid>
      </Grid>

      <Box>
        <Button type="submit" variant="contained" loading={pending} startIcon={<Iconify icon="solar:diskette-bold-duotone" />}>
          {department ? 'Save the department' : 'Add the department'}
        </Button>
      </Box>
    </Stack>
  );
}

/** Deleting a department: no item moves, only the question of where its shelves hang. */
export function DepartmentDelete({ department, others }: { department: ShopDepartment; others: ShopDepartment[] }) {
  const [state, action, pending] = useActionState<CategoryActionState, FormData>(deleteDepartment, {});

  return (
    <Stack component="form" action={action} spacing={2} sx={{ pt: 1 }}>
      <Said state={state} />
      <input type="hidden" name="slug" value={department.department} />

      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {department.shelves.length > 0
          ? `${department.shelves.length} shel${department.shelves.length === 1 ? 'f hangs' : 'ves hang'} under ${department.name}. No product moves — the shelves go under the department picked here, or under none, where the app lists them as “More”.`
          : `Nothing hangs under ${department.name}, so it can go.`}
      </Typography>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            select
            name="moveTo"
            label="Put its shelves under"
            size="small"
            fullWidth
            defaultValue=""
            disabled={pending || department.shelves.length === 0}
          >
            <MenuItem value="">— no department (More) —</MenuItem>
            {others.map(other => (
              <MenuItem key={other.department} value={other.department}>
                {other.name}
              </MenuItem>
            ))}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            name="confirm"
            label={`Type ${department.department}`}
            size="small"
            fullWidth
            disabled={pending}
            helperText="This cannot be undone"
          />
        </Grid>
        <Grid size={12}>
          <TextField name="note" label="Note" size="small" fullWidth disabled={pending} helperText="Audit row" />
        </Grid>
      </Grid>

      <Box>
        <Button
          type="submit"
          color="error"
          variant="outlined"
          loading={pending}
          startIcon={<Iconify icon="solar:trash-bin-trash-bold-duotone" />}
        >
          Delete the department
        </Button>
      </Box>
    </Stack>
  );
}

export function AddDepartmentButton({ icons }: { icons: string[] }) {
  return (
    <DialogButton
      label="Add a department"
      icon="mingcute:add-line"
      variant="outlined"
      color="inherit"
      title="A new department"
      subtitle="A tab across the top of the app's shop. It shows once a shelf under it has items."
    >
      <DepartmentForm icons={icons} />
    </DialogButton>
  );
}

/** The two arrows along the row of departments. */
export function DepartmentOrderActions({
  department,
  first,
  last,
}: {
  department: ShopDepartment;
  first: boolean;
  last: boolean;
}) {
  return (
    <Stack direction="row" spacing={0} sx={{ alignItems: 'center' }}>
      <Nudge
        action={reorderDepartment}
        fields={{ slug: department.department }}
        direction="up"
        disabled={first}
        what={department.name}
      />
      <Nudge
        action={reorderDepartment}
        fields={{ slug: department.department }}
        direction="down"
        disabled={last}
        what={department.name}
      />
    </Stack>
  );
}

export function DepartmentRowActions({
  department,
  others,
  icons,
  departments,
}: {
  department: ShopDepartment;
  others: ShopDepartment[];
  icons: string[];
  departments: ShopDepartment[];
}) {
  return (
    <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end' }}>
      <DialogIconButton
        icon="solar:pen-bold-duotone"
        tooltip={`Edit ${department.name}`}
        title={department.name}
        subtitle={`The slug stays ${department.department} — its shelves carry it.`}
      >
        <DepartmentForm department={department} icons={icons} />
      </DialogIconButton>
      <DialogIconButton
        icon="mingcute:add-line"
        tooltip={`Add a shelf under ${department.name}`}
        color="primary"
        title={`A new shelf under ${department.name}`}
        subtitle="The slug is what every item on it will carry, so it is typed once and then fixed."
      >
        <CategoryForm icons={icons} departments={departments} department={department.department} />
      </DialogIconButton>
      <DialogIconButton
        icon="solar:trash-bin-trash-bold-duotone"
        tooltip={`Delete ${department.name}`}
        color="error"
        title={`Delete ${department.name}`}
        subtitle="Turning it off the app instead keeps it for later."
      >
        <DepartmentDelete department={department} others={others} />
      </DialogIconButton>
    </Stack>
  );
}

/**
 * "Load the standard structure": Men, Women, Kids, Sports, Nutrition and
 * Tech & Wearables, each with the
 * shelves and subcategories a sports shop starts from. Adds only what is
 * missing, so pressing it on an arranged shop changes nothing of the
 * operator's — and no product moves.
 */
export function StarterTreeButton() {
  return (
    <DialogButton
      label="Load the standard structure"
      icon="solar:layers-bold-duotone"
      variant="outlined"
      color="inherit"
      title="The standard structure"
      subtitle="Men · Women · Kids · Sports · Nutrition · Tech & Wearables, each with its shelves and subcategories."
    >
      <StarterTreeForm />
    </DialogButton>
  );
}

function StarterTreeForm() {
  const [state, action, pending] = useActionState<CategoryActionState, FormData>(applyStarterTree, {});

  return (
    <Stack component="form" action={action} spacing={2} sx={{ pt: 1 }}>
      <Said state={state} />
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        Adds what is missing of: <b>Men</b> (Clothing, Footwear, Accessories), <b>Women</b> (Clothing, Footwear,
        Accessories), <b>Kids</b> (Clothing, Footwear, Sports &amp; Play), <b>Sports</b> (Running, Gym &amp; Fitness,
        Yoga, Cycling, Swimming, Badminton, Cricket, Football, Hiking &amp; Trekking, Tennis, Table Tennis, Basketball,
        Boxing &amp; MMA), <b>Nutrition</b> (Protein &amp; Supplements, Energy &amp; Hydration, Healthy Food) and{' '}
        <b>Tech &amp; Wearables</b> (Smart Wearables, Sports Audio, Smart Fitness) — each with its subcategories, such as
        Men › Clothing › T-shirts. A shelf you already have gets only the subcategories it is missing, added at the end.
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        Safe to press again: anything already here — even renamed — is left as it is, and no product moves. Empty
        shelves stay hidden in the app until something is filed on them.
      </Typography>
      <TextField name="note" label="Note" size="small" fullWidth disabled={pending} helperText="Audit row" />
      <Box>
        <Button type="submit" variant="contained" loading={pending} startIcon={<Iconify icon="solar:layers-bold-duotone" />}>
          Add the missing parts
        </Button>
      </Box>
    </Stack>
  );
}
