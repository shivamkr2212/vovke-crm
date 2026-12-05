'use client';

import { useActionState } from 'react';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { Iconify } from '@/src/components/iconify/iconify';
import { DialogButton, DialogIconButton } from '@/src/components/ui/dialog-button';
import type { ProductQuestion } from '@/src/lib/types';

import {
  addProductFaq,
  answerQuestion,
  deleteQuestion,
  rejectQuestion,
  type QuestionActionState,
} from './actions';

function Said({ state }: { state: QuestionActionState }) {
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

function AnswerForm({ question }: { question: ProductQuestion }) {
  const [state, action, pending] = useActionState<QuestionActionState, FormData>(answerQuestion, {});
  return (
    <Stack component="form" action={action} spacing={2} sx={{ pt: 1 }}>
      <Said state={state} />
      <input type="hidden" name="id" value={question.id} />
      <input type="hidden" name="itemId" value={question.item.id} />
      <TextField
        name="question"
        label="The question, as published"
        size="small"
        fullWidth
        multiline
        defaultValue={question.question}
        disabled={pending}
        slotProps={{ htmlInput: { maxLength: 300 } }}
        helperText="Fix a typo, or take out a phone number or an order number, before it goes public"
      />
      <TextField
        name="answer"
        label="Answer"
        size="small"
        fullWidth
        multiline
        minRows={3}
        required
        defaultValue={question.answer ?? ''}
        disabled={pending}
        slotProps={{ htmlInput: { maxLength: 1000 } }}
        helperText="Members read this on the product page"
      />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            name="answeredBy"
            label="Signed"
            size="small"
            fullWidth
            defaultValue={question.answeredBy ?? ''}
            placeholder="VOKVE team"
            disabled={pending}
            helperText="Empty = VOKVE team"
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { maxLength: 40 } }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField name="note" label="Note" size="small" fullWidth disabled={pending} helperText="Audit row" />
        </Grid>
      </Grid>
      <Box>
        <Button type="submit" variant="contained" loading={pending} startIcon={<Iconify icon="solar:chat-round-check-bold-duotone" />}>
          {question.status === 'answered' ? 'Save the answer' : 'Answer and publish'}
        </Button>
      </Box>
    </Stack>
  );
}

function ConfirmForm({
  question,
  act,
  label,
  color,
  explain,
}: {
  question: ProductQuestion;
  act: (previous: QuestionActionState, form: FormData) => Promise<QuestionActionState>;
  label: string;
  color: 'error' | 'warning';
  explain: string;
}) {
  const [state, action, pending] = useActionState<QuestionActionState, FormData>(act, {});
  return (
    <Stack component="form" action={action} spacing={2} sx={{ pt: 1 }}>
      <Said state={state} />
      <input type="hidden" name="id" value={question.id} />
      <input type="hidden" name="itemId" value={question.item.id} />
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        “{question.question}” — {explain}
      </Typography>
      <TextField name="note" label="Why (optional)" size="small" fullWidth disabled={pending || Boolean(state.ok)} />
      <Box>
        <Button type="submit" color={color} variant="contained" loading={pending} disabled={Boolean(state.ok)}>
          {label}
        </Button>
      </Box>
    </Stack>
  );
}

export function QuestionRowActions({ question }: { question: ProductQuestion }) {
  return (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
      <DialogButton
        label={question.status === 'answered' ? 'Edit answer' : 'Answer'}
        icon="solar:chat-round-check-bold-duotone"
        variant={question.status === 'pending' ? 'contained' : 'outlined'}
        color={question.status === 'pending' ? 'primary' : 'inherit'}
        title={question.status === 'answered' ? 'Change the answer' : 'Answer this question'}
        subtitle={`${question.item.emoji ?? ''} ${question.item.title}`.trim()}
        maxWidth="md"
      >
        <AnswerForm question={question} />
      </DialogButton>
      {question.status !== 'rejected' && (
        <DialogIconButton icon="solar:eye-closed-bold-duotone" tooltip="Don’t publish" title="Keep it off the product page?">
          <ConfirmForm
            question={question}
            act={rejectQuestion}
            label="Don’t publish"
            color="warning"
            explain="kept off the product page. The member still sees it, marked as not published. For an order problem, point them to Support."
          />
        </DialogIconButton>
      )}
      <DialogIconButton icon="solar:trash-bin-trash-bold-duotone" tooltip="Delete" color="error" title="Delete this question?">
        <ConfirmForm
          question={question}
          act={deleteQuestion}
          label="Delete it"
          color="error"
          explain="gone for good, from the product page and from the member’s own list."
        />
      </DialogIconButton>
    </Stack>
  );
}

function FaqForm({ itemId }: { itemId?: string }) {
  const [state, action, pending] = useActionState<QuestionActionState, FormData>(addProductFaq, {});
  return (
    <Stack component="form" action={action} spacing={2} sx={{ pt: 1 }}>
      <Said state={state} />
      {itemId ? (
        <input type="hidden" name="itemId" value={itemId} />
      ) : (
        <TextField
          name="itemId"
          label="Product slug"
          size="small"
          fullWidth
          required
          disabled={pending}
          helperText="As on the Catalogue — tee, hoodie"
        />
      )}
      <TextField
        name="question"
        label="Question"
        size="small"
        fullWidth
        required
        disabled={pending}
        slotProps={{ htmlInput: { maxLength: 300 } }}
        helperText="What people ask before buying — Is it machine washable?"
      />
      <TextField
        name="answer"
        label="Answer"
        size="small"
        fullWidth
        multiline
        minRows={3}
        required
        disabled={pending}
        slotProps={{ htmlInput: { maxLength: 1000 } }}
      />
      <TextField
        name="answeredBy"
        label="Signed"
        size="small"
        fullWidth
        placeholder="VOKVE team"
        disabled={pending}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { maxLength: 40 } }}
      />
      <Box>
        <Button type="submit" variant="contained" loading={pending} startIcon={<Iconify icon="solar:diskette-bold-duotone" />}>
          Publish
        </Button>
      </Box>
    </Stack>
  );
}

/** A question and answer written by the team, published at once. */
export function AddFaqButton({ itemId, label = 'Add a Q&A' }: { itemId?: string; label?: string }) {
  return (
    <DialogButton
      label={label}
      icon="mingcute:add-line"
      title="Add a question and its answer"
      subtitle="Published on the product page at once, signed by the team."
      maxWidth="sm"
    >
      <FaqForm itemId={itemId} />
    </DialogButton>
  );
}
