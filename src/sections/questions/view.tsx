import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { Label } from '@/src/components/label';
import {
  DataTable,
  FilterBar,
  OffsetPager,
  Panel,
  RowLink,
  SearchFilter,
  SelectFilter,
  Stat,
} from '@/src/components/ui';
import { adminGet } from '@/src/lib/api';
import { ago, number } from '@/src/lib/format';
import { paths } from '@/src/layout/paths';
import type { ProductQuestions } from '@/src/lib/types';

import { AddFaqButton, QuestionRowActions } from './forms';

export type QuestionsQuery = {
  state: 'pending' | 'answered' | 'rejected' | 'all';
  q: string;
  itemId: string;
  limit: number;
  offset: number;
};

const STATE_COLOR = { pending: 'warning', answered: 'success', rejected: 'default' } as const;
const STATE_WORD = { pending: 'waiting', answered: 'published', rejected: 'not published' } as const;

/**
 * Questions members asked on the product pages (RULES R22, D-128).
 *
 * The queue opens on the waiting ones, oldest first: nothing a member asks
 * is on the page until it is answered here, so an unanswered question is a
 * member still waiting. Answering publishes it and tells the asker.
 */
export async function QuestionsView({ query }: { query: QuestionsQuery }) {
  const questions = await adminGet<ProductQuestions>('/admin/shop/questions', {
    state: query.state,
    q: query.q || undefined,
    itemId: query.itemId || undefined,
    limit: query.limit,
    offset: query.offset,
  });
  const { counts, data } = questions;
  const oldest = query.state === 'pending' ? data[0] : undefined;

  return (
    <Stack spacing={3}>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Waiting for an answer"
            value={number(counts.pending)}
            icon="solar:chat-round-dots-bold-duotone"
            goodDirection="down"
            hint={oldest ? `oldest asked ${ago(oldest.askedAt)}` : counts.pending === 0 ? 'nobody is waiting' : undefined}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Published"
            value={number(counts.answered)}
            icon="solar:chat-round-check-bold-duotone"
            goodDirection="up"
            hint="answered, on the product pages"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Not published"
            value={number(counts.rejected)}
            icon="solar:eye-closed-bold-duotone"
            goodDirection="none"
            hint="spam, abuse, order problems"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Product"
            value={query.itemId || 'All'}
            icon="solar:box-bold-duotone"
            goodDirection="none"
            hint={query.itemId ? 'filtered to one product' : 'every product'}
          />
        </Grid>
      </Grid>

      <FilterBar>
        <SearchFilter value={query.q} placeholder="Words, asker, or a product slug" />
        <SelectFilter
          label="Show"
          param="state"
          value={query.state}
          options={[
            { value: 'pending', label: 'Waiting' },
            { value: 'answered', label: 'Published' },
            { value: 'rejected', label: 'Not published' },
            { value: 'all', label: 'All' },
          ]}
          width={160}
        />
        <SelectFilter
          label="Rows"
          param="limit"
          value={String(query.limit)}
          options={[25, 50, 100].map(option => ({ value: String(option), label: `${option} rows` }))}
          width={120}
        />
      </FilterBar>

      <Panel
        title={`${number(questions.total)} question${questions.total === 1 ? '' : 's'}`}
        subtitle={query.state === 'pending' ? 'oldest first — the member who has waited longest' : 'latest change first'}
        action={<AddFaqButton itemId={query.itemId || undefined} />}
        dense
      >
        <DataTable
          empty={query.state === 'pending' ? 'Nobody is waiting for an answer.' : 'Nothing here.'}
          columns={[
            { label: 'Question and answer' },
            { label: 'Product' },
            { label: 'Asked by' },
            { label: '', width: 300 },
          ]}
          rows={data.map(question => ({
            key: question.id,
            cells: [
              <Stack key="q" spacing={0.5} sx={{ maxWidth: 460 }}>
                <Typography variant="subtitle2">{question.question}</Typography>
                {question.answer && (
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {question.answer}
                  </Typography>
                )}
                <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5, alignItems: 'center' }}>
                  <Label color={STATE_COLOR[question.status]} variant="soft">
                    {STATE_WORD[question.status]}
                  </Label>
                  <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                    asked {ago(question.askedAt)}
                    {question.answeredAt ? ` · answered ${ago(question.answeredAt)} by ${question.answeredBy ?? 'VOKVE team'}` : ''}
                  </Typography>
                </Stack>
              </Stack>,
              <Stack key="item" spacing={0.25}>
                <RowLink href={{ pathname: paths.dashboard.catalogueItem(question.item.id) }} secondary={question.item.id}>
                  {question.item.emoji ? `${question.item.emoji} ` : ''}
                  {question.item.title}
                </RowLink>
                {!question.item.active && (
                  <Label color="error" variant="soft">
                    retired
                  </Label>
                )}
              </Stack>,
              question.member ? (
                <RowLink
                  key="member"
                  href={{ pathname: paths.dashboard.users.detail(question.member.id) }}
                  secondary={question.member.email ?? undefined}
                >
                  {question.member.name || question.authorName}
                </RowLink>
              ) : (
                <Typography key="member" variant="body2" sx={{ color: 'text.secondary' }}>
                  {question.authorName}
                </Typography>
              ),
              <QuestionRowActions key="actions" question={question} />,
            ],
          }))}
        />
        <OffsetPager total={questions.total} offset={query.offset} limit={query.limit} labels={["Previous", "Next"]} />
      </Panel>
    </Stack>
  );
}
