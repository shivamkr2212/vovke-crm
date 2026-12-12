'use client';

import { useMemo, useRef, useState, useTransition, type DragEvent } from 'react';
import { useRouter } from 'next/navigation';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Card from '@mui/material/Card';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import { Iconify } from '@/src/components/iconify/iconify';
import { Label } from '@/src/components/label';
import { Can } from '@/src/components/staff/staff-context';
// Straight from the files, not the `ui` index: the index also carries
// server-only pieces, and this is a client component.
import { Mono } from '@/src/components/ui/evidence';
import { FilterBar, OffsetPager, SearchFilter, SelectFilter, useParamNav } from '@/src/components/ui/filters';
import { dateTime, number } from '@/src/lib/format';
import type { MediaAsset, MediaFolder, MediaPage, MediaTree } from '@/src/lib/types';

import { makeFolder, moveImages, removeFolder, removeImages, updateImage } from './actions';
import { Bar } from './bar';
import { IMAGE_SPECS, MEDIA_KINDS, joinFolder, sizeLabel } from './names';
import { FIX_NOTE, chosenFromDrop, chosenFromInput, prepareImage, sendFixed } from './send';
import { useUploads } from './uploads';

/**
 * The image library as a file browser (RULES R18): folders down the side,
 * the folder's pictures in the middle, a whole folder from the computer
 * dropped in at once.
 *
 * Folders are how the pictures are kept; the **name** is how they are used.
 * A spreadsheet's images column — or, where it has none, the product's own
 * ID — is matched against the name, whichever folder the picture is in, and
 * the library holds each name once so that a name always means one picture.
 */

export interface MediaBrowserProps {
  tree: MediaTree;
  page: MediaPage;
  /** The folder being looked at; '' is the top. */
  folder: string;
  q: string;
  kind: string;
  sort: string;
  duplicates: boolean;
}

const TOP_LABEL = 'Top of the library';
const folderLabel = (path: string) => (path ? path : TOP_LABEL);

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function MediaBrowser({ tree, page, folder, q, kind, sort, duplicates }: MediaBrowserProps) {
  const nav = useParamNav();
  const { add, checking } = useUploads();
  const searching = q !== '' || duplicates;

  const [uploadKind, setUploadKind] = useState('shop');
  const [dragging, setDragging] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<'folder' | 'move' | 'delete' | null>(null);

  // Selection belongs to what is on screen: another folder, search or page
  // starts with nothing chosen, without an effect to clear it.
  const scope = `${folder}|${q}|${kind}|${sort}|${page.offset}|${duplicates}`;
  const [chosen, setChosen] = useState<{ scope: string; ids: string[] }>({ scope, ids: [] });
  const selected = chosen.scope === scope ? chosen.ids : [];
  const setSelected = (ids: string[]) => setChosen({ scope, ids });

  const filesInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);

  const go = (path: string) => nav.set({ folder: path || null, q: null, offset: null, duplicates: null });

  const children = useMemo(() => tree.folders.filter(row => row.parent === folder), [tree.folders, folder]);
  const here = tree.folders.find(row => row.path === folder);
  const open = page.data.find(asset => asset.id === openId) ?? null;
  const selectedAssets = page.data.filter(asset => selected.includes(asset.id));
  const allOnPage = page.data.length > 0 && page.data.every(asset => selected.includes(asset.id));

  const upload = async (picked: Awaited<ReturnType<typeof chosenFromDrop>>) => {
    if (picked.length === 0) return;
    await add(picked, { folder, kind: uploadKind });
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (!tree.storage.configured) return;
    void chosenFromDrop(event.dataTransfer).then(upload);
  };

  const crumbs = folder ? folder.split('/') : [];

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '264px minmax(0, 1fr)' },
        gap: 3,
        alignItems: 'start',
      }}
    >
      {/* ─── The side: the bucket and the folders ─── */}
      <Stack spacing={2}>
        <StorageCard tree={tree} />
        <FolderTree tree={tree} current={searching ? null : folder} onGo={go} onNew={() => setDialog('folder')} />
        {tree.duplicates > 0 && (
          <Alert
            severity="warning"
            variant="outlined"
            action={
              <Button size="small" color="inherit" onClick={() => nav.set({ duplicates: 'true', q: null, offset: null })}>
                Show
              </Button>
            }
          >
            {tree.duplicates} older image{tree.duplicates === 1 ? ' shares its name' : 's share a name'} with another. A
            sheet cannot tell them apart — rename them.
          </Alert>
        )}
      </Stack>

      {/* ─── The folder ─── */}
      <Stack
        spacing={2.5}
        onDragOver={event => {
          if (!tree.storage.configured) return;
          event.preventDefault();
          if (!dragging) setDragging(true);
        }}
        onDragLeave={event => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={onDrop}
        sx={{ minWidth: 0, pb: 16 }}
      >
        <Stack spacing={1}>
          <Breadcrumbs aria-label="Folder" separator="/" sx={{ typography: 'body2' }}>
            {crumbs.length === 0 && !searching ? (
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {TOP_LABEL}
              </Typography>
            ) : (
              <Link component="button" type="button" underline="hover" onClick={() => go('')}>
                {TOP_LABEL}
              </Link>
            )}
            {crumbs.map((part, index) => {
              const path = crumbs.slice(0, index + 1).join('/');
              const last = index === crumbs.length - 1 && !searching;
              return last ? (
                <Typography key={path} variant="body2" sx={{ fontWeight: 600 }}>
                  {part}
                </Typography>
              ) : (
                <Link key={path} component="button" type="button" underline="hover" onClick={() => go(path)}>
                  {part}
                </Link>
              );
            })}
            {searching && (
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {duplicates ? 'Names used twice' : `“${q}” in every folder`}
              </Typography>
            )}
          </Breadcrumbs>

          <Stack
            direction={{ xs: 'column', lg: 'row' }}
            spacing={2}
            sx={{ justifyContent: 'space-between', alignItems: { lg: 'flex-end' } }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h5" sx={{ overflowWrap: 'anywhere' }}>
                {searching ? (duplicates ? 'Older images that share a name' : 'Search results') : crumbs.at(-1) ?? TOP_LABEL}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {number(page.total)} image{page.total === 1 ? '' : 's'}
                {!searching && children.length > 0 ? ` · ${children.length} folder${children.length === 1 ? '' : 's'}` : ''}
                {!searching && folder ? (
                  <>
                    {' · '}
                    <Mono>{folder}/</Mono>
                  </>
                ) : null}
              </Typography>
            </Box>

            <Can permission="media.upload">
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                <Button
                  variant="outlined"
                  color="inherit"
                  onClick={() => setDialog('folder')}
                  startIcon={<Iconify icon="solar:add-folder-bold-duotone" />}
                >
                  New folder
                </Button>
                <Button
                  variant="outlined"
                  color="inherit"
                  disabled={!tree.storage.configured || checking}
                  onClick={() => folderInput.current?.click()}
                  startIcon={<Iconify icon="solar:folder-with-files-bold-duotone" />}
                >
                  Upload a folder
                </Button>
                <Button
                  variant="contained"
                  disabled={!tree.storage.configured || checking}
                  loading={checking}
                  onClick={() => filesInput.current?.click()}
                  startIcon={<Iconify icon="solar:upload-bold-duotone" />}
                >
                  Upload images
                </Button>
                <input
                  ref={filesInput}
                  hidden
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={event => {
                    const picked = chosenFromInput(event.target.files);
                    event.target.value = '';
                    void upload(picked);
                  }}
                />
                <input
                  // `webkitdirectory` is not in React's attribute list; set on the element itself.
                  ref={element => {
                    folderInput.current = element;
                    element?.setAttribute('webkitdirectory', '');
                  }}
                  hidden
                  type="file"
                  multiple
                  onChange={event => {
                    const picked = chosenFromInput(event.target.files);
                    event.target.value = '';
                    void upload(picked);
                  }}
                />
              </Stack>
            </Can>
          </Stack>
        </Stack>

        <FilterBar>
          <SearchFilter value={q} placeholder="Search every folder by name" resets={['offset', 'duplicates']} />
          <SelectFilter
            label="Order"
            param="sort"
            value={sort}
            options={[
              { value: 'newest', label: 'Newest first' },
              { value: 'name', label: 'By name' },
            ]}
          />
          <SelectFilter
            label="For"
            param="kind"
            value={kind}
            width={160}
            options={[{ value: '', label: 'Everything' }, ...MEDIA_KINDS.map(row => ({ value: row.value, label: row.label }))]}
          />
        </FilterBar>

        {!tree.storage.configured && (
          <Alert severity="warning" variant="outlined">
            Image storage is not set up on the API, so nothing can be uploaded. Set AWS_REGION, AWS_S3_BUCKET,
            AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY on vokve-backend and restart it.
          </Alert>
        )}

        {tree.storage.configured && (
          <Can permission="media.upload">
            <Box
              sx={{
                border: '2px dashed',
                borderColor: dragging ? 'primary.main' : 'divider',
                bgcolor: dragging ? 'action.hover' : 'background.paper',
                borderRadius: 2,
                px: 2.5,
                py: 2,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 2,
                transition: 'border-color 120ms, background-color 120ms',
              }}
            >
              <Box
                sx={{
                  width: 44,
                  height: 44,
                  borderRadius: 1.5,
                  bgcolor: 'primary.lighter',
                  color: 'primary.main',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Iconify icon="solar:cloud-upload-bold-duotone" width={24} />
              </Box>
              <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
                <Typography variant="subtitle2">
                  {dragging ? `Let go to upload into ${folderLabel(folder)}` : 'Drag images — or whole folders — here'}
                </Typography>
                <Typography variant="caption" component="div" sx={{ color: 'text.secondary' }}>
                  JPEG, PNG or WebP into {folder ? <Mono>{folder}</Mono> : 'the top of the library'}. A folder keeps the
                  folders inside it. Name each picture the way the sheet will — or after the product ID:{' '}
                  <Mono>travel-bottle.jpg</Mono>, <Mono>travel-bottle-2.jpg</Mono>.
                </Typography>
                {IMAGE_SPECS[uploadKind] && (
                  <Typography variant="caption" component="div" sx={{ color: 'text.primary', mt: 0.5 }}>
                    <Iconify icon="solar:info-circle-bold-duotone" width={14} sx={{ verticalAlign: '-2px', mr: 0.5, color: 'info.main' }} />
                    {IMAGE_SPECS[uploadKind]!.hint} A wrong shape is offered a fix before upload; too small is refused.
                  </Typography>
                )}
              </Box>
              <TextField
                select
                size="small"
                label="These are for"
                value={uploadKind}
                onChange={event => setUploadKind(event.target.value)}
                sx={{ width: 170 }}
              >
                {MEDIA_KINDS.map(row => (
                  <MenuItem key={row.value} value={row.value}>
                    {row.label}
                  </MenuItem>
                ))}
              </TextField>
            </Box>
          </Can>
        )}

        {!searching && children.length > 0 && (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 1.5 }}>
            {children.map(child => (
              <FolderTile key={child.path} folder={child} tree={tree} onOpen={() => go(child.path)} />
            ))}
          </Box>
        )}

        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minHeight: 44, flexWrap: 'wrap', gap: 1 }}>
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={allOnPage}
                indeterminate={selected.length > 0 && !allOnPage}
                disabled={page.data.length === 0}
                onChange={() => setSelected(allOnPage ? [] : page.data.map(asset => asset.id))}
              />
            }
            label={<Typography variant="body2">Select all on this page</Typography>}
          />
          {selected.length > 0 && (
            <Stack
              direction="row"
              spacing={0.5}
              sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 0.5, bgcolor: 'grey.800', color: 'common.white', borderRadius: 1.5, pl: 1.5, pr: 0.5, py: 0.5 }}
            >
              <Typography variant="subtitle2" sx={{ mr: 1 }}>
                {selected.length} selected
              </Typography>
              <Button
                size="small"
                color="inherit"
                onClick={async () => {
                  const ok = await copyText(selectedAssets.map(asset => asset.filename).join('\n'));
                  setToast(ok ? `Copied ${selected.length} name(s) — paste them into the sheet's Images column.` : 'The browser refused the clipboard.');
                }}
              >
                Copy names
              </Button>
              <Button
                size="small"
                color="inherit"
                onClick={async () => {
                  const ok = await copyText(selectedAssets.map(asset => asset.url).join('\n'));
                  setToast(ok ? `Copied ${selected.length} address(es).` : 'The browser refused the clipboard.');
                }}
              >
                Copy URLs
              </Button>
              <Can permission="media.upload">
                <Button size="small" color="inherit" onClick={() => setDialog('move')}>
                  Move to…
                </Button>
              </Can>
              <Can permission="media.delete">
                <Button size="small" color="error" variant="contained" onClick={() => setDialog('delete')}>
                  Delete
                </Button>
              </Can>
              <IconButton size="small" color="inherit" onClick={() => setSelected([])} aria-label="Clear the selection">
                <Iconify icon="eva:close-fill" width={18} />
              </IconButton>
            </Stack>
          )}
        </Stack>

        {page.data.length === 0 ? (
          <Card variant="outlined" sx={{ p: 5, textAlign: 'center' }}>
            <Typography variant="subtitle1">
              {searching ? (duplicates ? 'No names are used twice.' : `No image is called anything like “${q}”.`) : 'Nothing in this folder yet.'}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
              {searching ? 'Search looks at every folder.' : 'Drop pictures or a folder anywhere here, or use Upload.'}
            </Typography>
            {!searching && folder && children.length === 0 && (
              <Can permission="media.delete">
                <RemoveFolderButton path={folder} onRemoved={parent => go(parent)} />
              </Can>
            )}
          </Card>
        ) : (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(164px, 1fr))', gap: 2 }}>
            {page.data.map(asset => (
              <ImageCard
                key={asset.id}
                asset={asset}
                showFolder={searching}
                selected={selected.includes(asset.id)}
                onToggle={() =>
                  setSelected(selected.includes(asset.id) ? selected.filter(id => id !== asset.id) : [...selected, asset.id])
                }
                onOpen={() => setOpenId(asset.id)}
              />
            ))}
          </Box>
        )}

        <OffsetPager total={page.total} offset={page.offset} limit={page.limit} labels={['Previous', 'Next']} />
        {here === undefined && folder && !searching && page.total === 0 && (
          <Typography variant="caption" sx={{ color: 'text.disabled' }}>
            There is no folder called {folder}.
          </Typography>
        )}
      </Stack>

      <DetailsDrawer asset={open} tree={tree} onClose={() => setOpenId(null)} onSaid={setToast} />

      <NewFolderDialog
        open={dialog === 'folder'}
        parent={folder}
        onClose={() => setDialog(null)}
        onMade={path => {
          setDialog(null);
          go(path);
        }}
      />
      <MoveDialog
        open={dialog === 'move'}
        ids={selected}
        tree={tree}
        from={folder}
        onClose={() => setDialog(null)}
        onMoved={said => {
          setDialog(null);
          setSelected([]);
          setToast(said);
        }}
      />
      <DeleteDialog
        open={dialog === 'delete'}
        assets={selectedAssets}
        onClose={() => setDialog(null)}
        onDone={said => {
          setSelected([]);
          setToast(said);
        }}
      />

      <Snackbar open={toast !== null} autoHideDuration={5000} onClose={() => setToast(null)} message={toast} />
    </Box>
  );
}

/** The bucket: whether it is wired, and what it holds. */
function StorageCard({ tree }: { tree: MediaTree }) {
  return (
    <Card variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1.25}>
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="overline" sx={{ color: 'text.secondary' }}>
            Image storage
          </Typography>
          <Label color={tree.storage.configured ? 'success' : 'warning'} variant="soft">
            {tree.storage.configured ? 'Connected' : 'Not set up'}
          </Label>
        </Stack>
        {tree.storage.bucket && (
          <Box>
            <Mono>{tree.storage.bucket}</Mono>
            <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
              S3 · {tree.storage.region ?? 'region not set'}
            </Typography>
          </Box>
        )}
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
          <Box sx={{ bgcolor: 'background.neutral', borderRadius: 1, px: 1.25, py: 1 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Images
            </Typography>
            <Typography variant="subtitle2">{number(tree.total.count)}</Typography>
          </Box>
          <Box sx={{ bgcolor: 'background.neutral', borderRadius: 1, px: 1.25, py: 1 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Stored
            </Typography>
            <Typography variant="subtitle2">{sizeLabel(tree.total.bytes)}</Typography>
          </Box>
        </Box>
      </Stack>
    </Card>
  );
}

/** What a folder holds, counting the folders inside it. */
function deepCount(tree: MediaTree, path: string): number {
  return tree.folders
    .filter(row => row.path === path || row.path.startsWith(`${path}/`))
    .reduce((sum, row) => sum + row.count, 0);
}

function FolderTree({
  tree,
  current,
  onGo,
  onNew,
}: {
  tree: MediaTree;
  current: string | null;
  onGo: (path: string) => void;
  onNew: () => void;
}) {
  const row = (path: string, name: string, depth: number, count: number, icon: string) => {
    const active = current === path;
    return (
      <ButtonBase
        key={path || 'top'}
        onClick={() => onGo(path)}
        aria-current={active ? 'page' : undefined}
        sx={{
          width: 1,
          justifyContent: 'flex-start',
          gap: 1,
          minHeight: 36,
          borderRadius: 1,
          pl: 1 + depth * 2,
          pr: 1,
          typography: 'body2',
          fontWeight: active ? 600 : 400,
          color: active ? 'primary.main' : 'text.primary',
          bgcolor: active ? 'action.selected' : 'transparent',
          '&:hover': { bgcolor: 'action.hover' },
        }}
      >
        <Iconify icon={icon} width={18} sx={{ flexShrink: 0, color: active ? 'primary.main' : 'text.secondary' }} />
        <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'left' }}>
          {name}
        </Box>
        {count > 0 && (
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {number(count)}
          </Typography>
        )}
      </ButtonBase>
    );
  };

  return (
    <Card variant="outlined" sx={{ p: 1.5 }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', px: 0.5, mb: 0.5 }}>
        <Typography variant="overline" sx={{ color: 'text.secondary' }}>
          Folders
        </Typography>
        <Can permission="media.upload">
          <Button size="small" onClick={onNew} startIcon={<Iconify icon="solar:add-folder-bold-duotone" width={16} />}>
            New
          </Button>
        </Can>
      </Stack>
      <Stack component="nav" aria-label="Folders" spacing={0.25}>
        {row('', TOP_LABEL, 0, tree.top.count, 'solar:home-2-bold-duotone')}
        {tree.folders.map(folder =>
          row(
            folder.path,
            folder.name,
            folder.path.split('/').length,
            folder.count,
            current === folder.path ? 'solar:folder-open-bold-duotone' : 'solar:folder-bold-duotone',
          ),
        )}
      </Stack>
      {tree.folders.length === 0 && (
        <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', px: 1, pt: 1 }}>
          No folders yet. Make one, or upload a folder from the computer and its folders come with it.
        </Typography>
      )}
    </Card>
  );
}

function FolderTile({ folder, tree, onOpen }: { folder: MediaFolder; tree: MediaTree; onOpen: () => void }) {
  const total = deepCount(tree, folder.path);
  const inside = tree.folders.filter(row => row.parent === folder.path).length;
  return (
    <Card variant="outlined">
      <ButtonBase onClick={onOpen} sx={{ width: 1, justifyContent: 'flex-start', gap: 1.5, p: 1.5, textAlign: 'left' }}>
        <Iconify icon="solar:folder-bold-duotone" width={28} sx={{ color: 'warning.main', flexShrink: 0 }} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" noWrap>
            {folder.name}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {number(total)} image{total === 1 ? '' : 's'}
            {inside > 0 ? ` · ${inside} folder${inside === 1 ? '' : 's'}` : ''}
          </Typography>
        </Box>
      </ButtonBase>
    </Card>
  );
}

/**
 * Why an image already in the library falls short of its kind's rule — an
 * older upload, from before the rule, or one moved between kinds. Null when
 * it meets it, or its size was never read.
 */
function offSpec(asset: MediaAsset): string | null {
  const spec = IMAGE_SPECS[asset.kind];
  if (!spec || !asset.width || !asset.height) return null;
  if (Math.abs(asset.width / asset.height - 1) > 0.02) return 'Not square — the app crops its edges. Replace it with a square one.';
  if (Math.min(asset.width, asset.height) < spec.minSide) return `Smaller than ${spec.minSide} × ${spec.minSide} — may look blurred.`;
  return null;
}

/** Uploaded in the last ten minutes: the ones somebody is about to look for. */
const isNew = (asset: MediaAsset) =>
  asset.uploadedAt !== null && Date.now() - new Date(asset.uploadedAt).getTime() < 10 * 60 * 1000;

function ImageCard({
  asset,
  selected,
  showFolder,
  onToggle,
  onOpen,
}: {
  asset: MediaAsset;
  selected: boolean;
  showFolder: boolean;
  onToggle: () => void;
  onOpen: () => void;
}) {
  return (
    <Card
      variant="outlined"
      sx={{
        position: 'relative',
        borderColor: selected ? 'primary.main' : 'divider',
        boxShadow: selected ? theme => `0 0 0 2px ${theme.palette.primary.main}` : 'none',
      }}
    >
      <ButtonBase onClick={onOpen} aria-label={`Open ${asset.filename}`} sx={{ display: 'block', width: 1 }}>
        <Box
          component="img"
          src={asset.url}
          alt=""
          loading="lazy"
          sx={{ width: 1, aspectRatio: '4 / 3', objectFit: 'cover', display: 'block', bgcolor: 'background.neutral' }}
        />
      </ButtonBase>
      <Box
        sx={{
          position: 'absolute',
          top: 6,
          left: 6,
          bgcolor: 'background.paper',
          borderRadius: 1,
          boxShadow: 1,
        }}
      >
        <Checkbox size="small" checked={selected} onChange={onToggle} slotProps={{ input: { 'aria-label': `Select ${asset.filename}` } }} />
      </Box>
      {isNew(asset) && (
        <Label color="success" variant="filled" sx={{ position: 'absolute', top: 10, right: 8 }}>
          New
        </Label>
      )}
      {!asset.nameKey && (
        <Tooltip title="Another image has this name. Rename one so a sheet can tell them apart.">
          <Label color="warning" variant="filled" sx={{ position: 'absolute', bottom: 64, right: 8 }}>
            Name used twice
          </Label>
        </Tooltip>
      )}
      <Box sx={{ px: 1.25, py: 1 }}>
        <Tooltip title={asset.filename}>
          <Typography variant="subtitle2" noWrap>
            {asset.filename}
          </Typography>
        </Tooltip>
        <Typography variant="caption" noWrap sx={{ display: 'block', color: offSpec(asset) ? 'warning.dark' : 'text.secondary' }}>
          {asset.width && asset.height ? `${asset.width}×${asset.height}` : sizeLabel(asset.bytes)}
          {showFolder ? ` · ${folderLabel(asset.folder ?? '')}` : ` · ${asset.kind}`}
          {offSpec(asset) ? ' · not to size' : ''}
        </Typography>
      </Box>
    </Card>
  );
}

/** Every folder as a choice, the top first. */
function folderOptions(tree: MediaTree) {
  return [{ value: '', label: TOP_LABEL }, ...tree.folders.map(row => ({ value: row.path, label: row.path }))];
}

function DetailsDrawer({
  asset,
  tree,
  onClose,
  onSaid,
}: {
  asset: MediaAsset | null;
  tree: MediaTree;
  onClose: () => void;
  onSaid: (said: string) => void;
}) {
  return (
    <Drawer anchor="right" open={asset !== null} onClose={onClose} slotProps={{ paper: { sx: { width: { xs: 1, sm: 400 } } } }}>
      {asset && <Details key={asset.id + (asset.updatedAt ?? '')} asset={asset} tree={tree} onClose={onClose} onSaid={onSaid} />}
    </Drawer>
  );
}

function Details({
  asset,
  tree,
  onClose,
  onSaid,
}: {
  asset: MediaAsset;
  tree: MediaTree;
  onClose: () => void;
  onSaid: (said: string) => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(asset.filename);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [arming, setArming] = useState(false);
  const [sending, setSending] = useState<number | null>(null);
  const replaceInput = useRef<HTMLInputElement>(null);

  const save = (patch: { filename?: string; folder?: string; kind?: string }, said: string) =>
    start(async () => {
      setError(null);
      const result = await updateImage(asset.id, patch);
      if ('error' in result) setError(result.error);
      else onSaid(said);
    });

  const replace = async (file: File | undefined) => {
    if (!file) return;
    // The same rule as any upload for this kind; a wrong shape is fixed the
    // kind's own way (a product on white edges, a food cropped), and said so.
    const ready = await prepareImage(file, asset.kind);
    if (!ready.ok) {
      setError(ready.problem);
      return;
    }
    setError(null);
    setSending(0);
    const answer = await sendFixed(
      ready.file,
      {
        kind: asset.kind,
        filename: asset.filename,
        folder: asset.folder ?? '',
        contentType: ready.contentType,
        replace: asset.id,
        fix: ready.fix,
      },
      { onProgress: share => setSending(Math.round(share * 100)) },
    );
    setSending(null);
    if (!answer.ok) {
      setError(answer.error);
      return;
    }
    const moved = (answer.asset as { repointed?: { products: number; popups: number } }).repointed;
    onSaid(
      `Replaced ${asset.filename}${ready.fix ? ` (${FIX_NOTE[ready.fix].toLowerCase()})` : ''}${
        moved && moved.products + moved.popups > 0 ? ` — ${moved.products} product(s) and ${moved.popups} pop-up(s) now show the new picture` : ''
      }.`,
    );
    router.refresh();
  };

  return (
    <Stack spacing={2} sx={{ p: 2.5 }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h6">Image</Typography>
        <IconButton onClick={onClose} aria-label="Close">
          <Iconify icon="eva:close-fill" />
        </IconButton>
      </Stack>

      <Box
        component="a"
        href={asset.url}
        target="_blank"
        rel="noreferrer"
        sx={{ display: 'block', borderRadius: 1.5, overflow: 'hidden', bgcolor: 'background.neutral', aspectRatio: '4 / 3' }}
      >
        <Box component="img" src={asset.url} alt={asset.filename} sx={{ width: 1, height: 1, objectFit: 'contain', display: 'block' }} />
      </Box>

      {error && (
        <Alert severity="error" variant="outlined">
          {error}
        </Alert>
      )}
      {sending !== null && (
        <Stack spacing={0.5}>
          <Typography variant="caption">{sending >= 100 ? 'Saving…' : `Sending the new picture… ${sending}%`}</Typography>
          <Bar value={sending} busy={sending >= 100} />
        </Stack>
      )}

      <Can permission="media.upload" fallback={<Typography variant="subtitle1">{asset.filename}</Typography>}>
        <Stack
          component="form"
          direction="row"
          spacing={1}
          onSubmit={event => {
            event.preventDefault();
            if (name.trim() && name.trim() !== asset.filename) save({ filename: name.trim() }, `Renamed to ${name.trim()}.`);
          }}
        >
          <TextField
            label="Name"
            size="small"
            fullWidth
            value={name}
            onChange={event => setName(event.target.value)}
            disabled={pending}
            helperText="What a spreadsheet's images column is matched against. The link does not change."
            slotProps={{ htmlInput: { maxLength: 160 } }}
          />
          <Button type="submit" variant="contained" disabled={pending || !name.trim() || name.trim() === asset.filename} sx={{ alignSelf: 'flex-start', mt: 0.25 }}>
            Save
          </Button>
        </Stack>
        <TextField
          select
          label="Folder"
          size="small"
          value={asset.folder ?? ''}
          disabled={pending}
          onChange={event => save({ folder: event.target.value }, `Moved to ${folderLabel(event.target.value)}.`)}
        >
          {folderOptions(tree).map(option => (
            <MenuItem key={option.value || 'top'} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="For"
          size="small"
          value={asset.kind}
          disabled={pending}
          onChange={event => save({ kind: event.target.value }, 'Saved.')}
          helperText="Only narrows the pickers — a pop-up's picture comes from Pop-up / ad"
        >
          {MEDIA_KINDS.map(row => (
            <MenuItem key={row.value} value={row.value}>
              {row.label}
            </MenuItem>
          ))}
        </TextField>
      </Can>

      <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: '112px minmax(0, 1fr)', rowGap: 1, columnGap: 1.5, typography: 'body2' }}>
        <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
          A sheet matches
        </Typography>
        <Box component="dd" sx={{ m: 0 }}>
          {asset.nameKey ? <Mono>{asset.nameKey}</Mono> : <Label color="warning">name used twice</Label>}
        </Box>
        <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
          Size
        </Typography>
        <Box component="dd" sx={{ m: 0 }}>
          {asset.width && asset.height ? `${asset.width} × ${asset.height} · ` : ''}
          {sizeLabel(asset.bytes)} · {asset.contentType.replace('image/', '').toUpperCase()}
          {offSpec(asset) ? (
            <Typography variant="caption" sx={{ display: 'block', color: 'warning.dark' }}>
              {offSpec(asset)}
            </Typography>
          ) : null}
        </Box>
        <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
          Photo credit
        </Typography>
        <Box component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>
          {asset.credit ? (
            <>
              {asset.credit.author ? `${asset.credit.author} · ` : ''}
              {asset.credit.licenceUrl ? (
                <Link href={asset.credit.licenceUrl} target="_blank" rel="noopener noreferrer license">
                  {asset.credit.licence}
                </Link>
              ) : (
                asset.credit.licence
              )}
              <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
                Listed on the website’s Photo credits page.{' '}
                {asset.credit.sourceUrl ? (
                  <Link href={asset.credit.sourceUrl} target="_blank" rel="noopener noreferrer">
                    Original
                  </Link>
                ) : null}
              </Typography>
            </>
          ) : (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              None — our own photo
            </Typography>
          )}
        </Box>
        <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
          Uploaded
        </Typography>
        <Box component="dd" sx={{ m: 0 }}>
          {dateTime(asset.uploadedAt)}
          {asset.uploadedBy ? (
            <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', overflowWrap: 'anywhere' }}>
              {asset.uploadedBy}
            </Typography>
          ) : null}
        </Box>
        <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
          Stored as
        </Typography>
        <Box component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>
          <Mono>{asset.key}</Mono>
        </Box>
      </Box>

      <Stack spacing={0.75}>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Address
        </Typography>
        <Box sx={{ bgcolor: 'background.neutral', borderRadius: 1, px: 1.25, py: 1, overflowWrap: 'anywhere' }}>
          <Mono>{asset.url}</Mono>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            startIcon={<Iconify icon="solar:copy-bold-duotone" />}
            onClick={async () => onSaid((await copyText(asset.url)) ? 'Address copied.' : 'The browser refused the clipboard.')}
          >
            Copy URL
          </Button>
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            startIcon={<Iconify icon="solar:copy-bold-duotone" />}
            onClick={async () => onSaid((await copyText(asset.filename)) ? 'Name copied.' : 'The browser refused the clipboard.')}
          >
            Copy name
          </Button>
        </Stack>
      </Stack>

      <Divider />

      <Can permission="media.upload">
        <Stack spacing={0.75}>
          <Button
            variant="outlined"
            disabled={sending !== null}
            startIcon={<Iconify icon="solar:refresh-bold-duotone" />}
            onClick={() => replaceInput.current?.click()}
          >
            Replace the picture
          </Button>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Keeps this name and folder. Every product and pop-up showing it switches to the new picture.
          </Typography>
          <input
            ref={replaceInput}
            hidden
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={event => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void replace(file);
            }}
          />
        </Stack>
      </Can>

      <Can permission="media.delete">
        {arming ? (
          <Stack direction="row" spacing={1}>
            <Button
              color="error"
              variant="contained"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const result = await removeImages([asset.id]);
                  if ('error' in result) setError(result.error);
                  else if (result.blocked.length > 0) {
                    setError(result.blocked[0].reason);
                    setArming(false);
                  } else {
                    onSaid(`Deleted ${asset.filename}.`);
                    onClose();
                  }
                })
              }
            >
              Delete for good
            </Button>
            <Button color="inherit" onClick={() => setArming(false)}>
              Keep it
            </Button>
          </Stack>
        ) : (
          <Button color="error" startIcon={<Iconify icon="solar:trash-bin-trash-bold-duotone" />} onClick={() => setArming(true)}>
            Delete
          </Button>
        )}
      </Can>
    </Stack>
  );
}

function NewFolderDialog({
  open,
  parent,
  onClose,
  onMade,
}: {
  open: boolean;
  parent: string;
  onClose: () => void;
  onMade: (path: string) => void;
}) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const path = joinFolder(parent, name);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <Box
        component="form"
        onSubmit={event => {
          event.preventDefault();
          start(async () => {
            const result = await makeFolder(path);
            if ('error' in result) setError(result.error);
            else {
              setName('');
              setError(null);
              onMade(result.path);
            }
          });
        }}
      >
        <DialogTitle>New folder</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && (
              <Alert severity="error" variant="outlined">
                {error}
              </Alert>
            )}
            <TextField
              autoFocus
              label="Name"
              size="small"
              fullWidth
              value={name}
              onChange={event => setName(event.target.value)}
              placeholder="e.g. diwali-2026"
              helperText={
                name.trim() ? (
                  <>
                    Will be <Mono>{path || '—'}</Mono>
                  </>
                ) : (
                  `Inside ${folderLabel(parent)}`
                )
              }
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button color="inherit" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" loading={pending} disabled={!path || path === parent}>
            Make it
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

function MoveDialog({
  open,
  ids,
  tree,
  from,
  onClose,
  onMoved,
}: {
  open: boolean;
  ids: string[];
  tree: MediaTree;
  from: string;
  onClose: () => void;
  onMoved: (said: string) => void;
}) {
  const [target, setTarget] = useState(from);
  const [fresh, setFresh] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const destination = fresh.trim() ? joinFolder(target, fresh) : target;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>
        Move {ids.length} image{ids.length === 1 ? '' : 's'}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {error && (
            <Alert severity="error" variant="outlined">
              {error}
            </Alert>
          )}
          <TextField select label="Into" size="small" value={target} onChange={event => setTarget(event.target.value)}>
            {folderOptions(tree).map(option => (
              <MenuItem key={option.value || 'top'} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="…or a new folder inside it"
            size="small"
            value={fresh}
            onChange={event => setFresh(event.target.value)}
            helperText={fresh.trim() ? `Will be ${destination || TOP_LABEL}` : 'Optional'}
          />
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Names and links stay the same, so products and sheets are not affected.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          loading={pending}
          disabled={ids.length === 0}
          startIcon={<Iconify icon="solar:move-to-folder-bold-duotone" />}
          onClick={() =>
            start(async () => {
              const result = await moveImages(ids, destination);
              if ('error' in result) setError(result.error);
              else {
                setError(null);
                setFresh('');
                onMoved(`Moved ${result.moved} image(s) to ${folderLabel(result.folder)}.`);
              }
            })
          }
        >
          Move
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function DeleteDialog({
  open,
  assets,
  onClose,
  onDone,
}: {
  open: boolean;
  assets: MediaAsset[];
  onClose: () => void;
  onDone: (said: string) => void;
}) {
  const [pending, start] = useTransition();
  const [blocked, setBlocked] = useState<{ id: string; filename: string | null; reason: string }[]>([]);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setBlocked([]);
    setError(null);
    onClose();
  };

  return (
    <Dialog open={open} onClose={close} maxWidth="sm" fullWidth>
      <DialogTitle>
        {blocked.length > 0
          ? `${blocked.length} image${blocked.length === 1 ? ' was' : 's were'} kept`
          : `Delete ${assets.length} image${assets.length === 1 ? '' : 's'}?`}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {error && (
            <Alert severity="error" variant="outlined">
              {error}
            </Alert>
          )}
          {blocked.length > 0 ? (
            <Alert severity="warning" variant="outlined">
              Something still shows {blocked.length === 1 ? 'it' : 'them'} — the rest are deleted:
              {blocked.slice(0, 20).map(row => (
                <Typography key={row.id} variant="caption" sx={{ display: 'block' }}>
                  {row.reason}
                </Typography>
              ))}
            </Alert>
          ) : (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              They go from the library and the bucket, and cannot be brought back. Any image still on a product, food,
              diet plan or pop-up is kept and named instead.
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={close}>
          {blocked.length > 0 ? 'Close' : 'Cancel'}
        </Button>
        {blocked.length === 0 && (
          <Button
            color="error"
            variant="contained"
            loading={pending}
            disabled={assets.length === 0}
            onClick={() =>
              start(async () => {
                const result = await removeImages(assets.map(asset => asset.id));
                if ('error' in result) {
                  setError(result.error);
                  return;
                }
                onDone(`Deleted ${result.deleted.length} image(s)${result.blocked.length > 0 ? `, kept ${result.blocked.length}` : ''}.`);
                if (result.blocked.length > 0) setBlocked(result.blocked);
                else close();
              })
            }
          >
            Delete
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

function RemoveFolderButton({ path, onRemoved }: { path: string; onRemoved: (parent: string) => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <Stack spacing={1} sx={{ alignItems: 'center', mt: 2 }}>
      <Button
        size="small"
        color="error"
        loading={pending}
        startIcon={<Iconify icon="solar:trash-bin-trash-bold-duotone" />}
        onClick={() =>
          start(async () => {
            const result = await removeFolder(path);
            if ('error' in result) setError(result.error);
            else onRemoved(result.parent);
          })
        }
      >
        Remove this empty folder
      </Button>
      {error && (
        <Typography variant="caption" sx={{ color: 'error.main' }}>
          {error}
        </Typography>
      )}
    </Stack>
  );
}
