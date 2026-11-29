import { type FormEvent, type KeyboardEvent, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import { Alert } from "../components/Alert";
import { BlobImage } from "../components/BlobImage";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ChoiceGroup } from "../components/ChoiceGroup";
import { Disclosure } from "../components/Disclosure";
import { DownloadButton } from "../components/DownloadButton";
import { ErrorAlert } from "../components/ErrorAlert";
import { Field } from "../components/Field";
import { FileDrop } from "../components/FileDrop";
import { Icon } from "../components/Icon";
import { ToolArt } from "../components/illustrations/ToolArt";
import { ImagePreview } from "../components/ImagePreview";
import { Meter } from "../components/Meter";
import { PageBody, PageHeader } from "../components/PageHeader";
import { PasswordInput } from "../components/PasswordInput";
import { StatusBadge } from "../components/StatusBadge";
import {
  api,
  type Capacity,
  type EmbeddingAlgorithm,
  type EmbeddingLayout,
  type HiddenImage,
  type KeyMethod,
  type Preflight,
  type PublicKeyInfo,
} from "../lib/api";
import { formatBytes, formatDimensions, formatProbability } from "../lib/format";
import {
  firstInvalidField,
  type HideFormErrors,
  RECOMMENDED_PASSWORD_LENGTH,
  validateHideForm,
} from "../lib/hideValidation";
import { RISK_PRESENTATION } from "../lib/presentation";
import { COVER_ACCEPT, type CoverImage, useCoverImage } from "../lib/useCoverImage";
import { type RequestState, useRequest } from "../lib/useRequest";
import { useWarnBeforeUnload } from "../lib/useWarnBeforeUnload";
import { useAppState } from "../state/AppState";
import { ALGORITHM_CHOICES, LAYOUT_CHOICES, METHOD_CHOICES, readHideHandoff } from "./options";

const FIELD_IDS = {
  cover: "hide-cover",
  message: "hide-message",
  password: "hide-password",
  confirmPassword: "hide-password-confirm",
  recipientKey: "hide-recipient-key",
} as const;

const SENDING_TIPS = [
  "Send the PNG as a file or document attachment, not as a photo. Apps that recompress photos erase the message.",
  "Don't edit, crop, resize or screenshot the image.",
];

export function HidePage() {
  const { handoffCover, setHandoffCover, recipientKey: savedKey } = useAppState();
  const cover = useCoverImage(handoffCover);
  // The hand-off is consumed once; clear it when leaving so it is not reused later.
  useEffect(() => () => setHandoffCover(null), [setHandoffCover]);

  const [message, setMessage] = useState("");
  const handoff = readHideHandoff(useLocation().state);
  const [method, setMethod] = useState<KeyMethod>(handoff?.method ?? (savedKey ? "public_key" : "password"));
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [recipientKey, setRecipientKey] = useState(savedKey?.publicKeyBase64 ?? "");
  const [algorithm, setAlgorithm] = useState<EmbeddingAlgorithm>("matching");
  const [layout, setLayout] = useState<EmbeddingLayout>("pseudorandom");
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false);

  const keyCheck = useRequest<PublicKeyInfo>();
  const runKeyCheck = keyCheck.run;
  const hideRequest = useRequest<HiddenImage>();
  const isExampleKey = keyCheck.state.status === "success" && keyCheck.state.data.is_example_key;

  // A key handed over from the Keys page is checked straight away, so its fingerprint (and an example-key
  // warning) show without the user touching the field.
  const savedKeyBase64 = savedKey?.publicKeyBase64;
  useEffect(() => {
    if (savedKeyBase64) void runKeyCheck((signal) => api.inspectPublicKey(savedKeyBase64, signal));
  }, [savedKeyBase64, runKeyCheck]);
  const messageBytes = new TextEncoder().encode(message).length;
  const capacity = cover.capacity.status === "success" ? cover.capacity.data : null;
  const capacityBytes = capacity ? capacity.max_message_bytes[method] : null;

  const errors = validateHideForm({
    hasCover: cover.file !== null,
    messageBytes,
    capacityBytes,
    method,
    password,
    confirmPassword,
    recipientKey,
    recipientKeyProblem: keyCheck.state.status === "error" ? keyCheck.state.error.message : null,
  });
  const visibleErrors: HideFormErrors = hasTriedSubmit ? errors : {};

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setHasTriedSubmit(true);
    const invalidField = firstInvalidField(errors);
    if (invalidField) {
      document.getElementById(FIELD_IDS[invalidField])?.focus();
      return;
    }
    if (!cover.file) return;
    const coverFile = cover.file;
    const protection = method === "password" ? { method, password } : { method, recipientPublicKey: recipientKey };
    void hideRequest.run((signal) => api.hide({ cover: coverFile, message, protection, algorithm, layout }, signal));
  }

  function fillExampleKey() {
    void keyCheck.run(async (signal) => {
      const example = await api.exampleKeyPair(signal);
      setRecipientKey(example.public_key_base64);
      return { public_key_base64: example.public_key_base64, fingerprint: example.fingerprint, is_example_key: true };
    });
  }

  function startOver() {
    hideRequest.reset();
    cover.clear();
    setMessage("");
    setHasTriedSubmit(false);
  }

  if (hideRequest.state.status === "success" && cover.file) {
    return (
      <HideResult
        cover={cover.file}
        result={hideRequest.state.data}
        usedPassword={method === "password"}
        usedExampleKey={method === "public_key" && isExampleKey}
        onStartOver={startOver}
      />
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Send"
        art={<ToolArt name="hide" isAmbient />}
        title="Hide a message"
        description="Encrypt a message and hide it in an image. The result looks identical to the original; only the password or the matching private key can read it."
      />
      <PageBody isNarrow>
        <form className="stack-lg" onSubmit={handleSubmit} noValidate>
          <CoverStep
            cover={cover}
            error={visibleErrors.cover}
            isEmbedding={hideRequest.state.status === "loading"}
          />
          <MessageStep
            message={message}
            onMessageChange={setMessage}
            messageBytes={messageBytes}
            capacityBytes={capacityBytes}
            error={visibleErrors.message}
            cover={cover.file}
            method={method}
          />
          <Card step="Step 03" title="Protection" description="Choose who can open the message.">
            <ChoiceGroup
              name="hide-method"
              legend="How to protect the message"
              choices={METHOD_CHOICES}
              value={method}
              onChange={setMethod}
              isLegendVisible={false}
            />
            {method === "password" ? (
              <PasswordFields
                password={password}
                confirmPassword={confirmPassword}
                onPasswordChange={setPassword}
                onConfirmChange={setConfirmPassword}
                errors={visibleErrors}
              />
            ) : (
              <RecipientKeyField
                value={recipientKey}
                onChange={(value) => {
                  setRecipientKey(value);
                  keyCheck.reset();
                }}
                onCheck={() => void keyCheck.run((signal) => api.inspectPublicKey(recipientKey, signal))}
                onUseExample={fillExampleKey}
                check={keyCheck.state}
                error={visibleErrors.recipientKey}
              />
            )}
          </Card>

          <Disclosure summary="Advanced options">
            <div className="stack">
              <ChoiceGroup
                name="hide-algorithm"
                legend="How pixels are changed"
                choices={ALGORITHM_CHOICES}
                value={algorithm}
                onChange={setAlgorithm}
                layout="stack"
              />
              <ChoiceGroup
                name="hide-layout"
                legend="Where bits are placed"
                choices={LAYOUT_CHOICES}
                value={layout}
                onChange={setLayout}
                layout="stack"
              />
              {layout === "sequential" && (
                <Alert tone="warning" title="Sequential placement is for experiments only">
                  Anyone can find the message bits without the key, and detectors spot it easily. The message itself
                  stays encrypted.
                </Alert>
              )}
            </div>
          </Disclosure>

          {hideRequest.state.status === "error" && <ErrorAlert error={hideRequest.state.error} />}
          {hasTriedSubmit && firstInvalidField(errors) && (
            <Alert tone="danger" title="Check the highlighted fields" live>
              Fix the items marked above, then try again.
            </Alert>
          )}

          <div className="actions actions--end">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              icon="lock"
              isLoading={hideRequest.state.status === "loading"}
              loadingLabel="Encrypting and hiding…"
            >
              Hide message
            </Button>
          </div>
        </form>
      </PageBody>
    </>
  );
}

interface CoverStepProps {
  cover: CoverImage;
  error: string | undefined;
  isEmbedding: boolean;
}

function CoverStep({ cover, error, isEmbedding }: CoverStepProps) {
  return (
    <Card
      step="Step 01"
      title="Cover image"
      description="Detailed photos (foliage, crowds, textures) hide messages best."
      footer={<CapacityFooter state={cover.capacity} />}
    >
      {cover.file ? (
        <ImagePreview
          file={cover.file}
          alt="Your chosen cover"
          onRemove={cover.clear}
          activity={isEmbedding ? "embedding" : null}
        />
      ) : (
        <div id={FIELD_IDS.cover} tabIndex={-1}>
          <FileDrop
            label="Drop an image here or click to browse"
            hint="PNG, JPEG, BMP or WebP"
            accept={COVER_ACCEPT}
            icon="upload"
            onFile={cover.choose}
            error={cover.fileError ?? error ?? null}
          />
        </div>
      )}
      {cover.capacity.status === "success" && cover.capacity.data.is_lossy_source && (
        <Alert tone="info" title="JPEG cover">
          That's fine: the result is saved as a PNG. Always send that PNG unchanged. Converting it back to JPEG erases
          the message.
        </Alert>
      )}
    </Card>
  );
}

function CapacityFooter({ state }: { state: RequestState<Capacity> }) {
  if (state.status === "loading") return <span>Measuring capacity…</span>;
  if (state.status === "error") return <span>{state.error.message}</span>;
  if (state.status !== "success") return <span>Capacity appears once you choose an image.</span>;
  const { width, height, max_message_bytes } = state.data;
  return (
    <span className="inline-stats">
      <span>{formatDimensions(width, height)}</span>
      <span>Holds up to {formatBytes(max_message_bytes.password)}</span>
    </span>
  );
}

interface MessageStepProps {
  message: string;
  onMessageChange: (message: string) => void;
  messageBytes: number;
  capacityBytes: number | null;
  error: string | undefined;
  cover: File | null;
  method: KeyMethod;
}

function MessageStep({ message, onMessageChange, messageBytes, capacityBytes, error, cover, method }: MessageStepProps) {
  const isOverCapacity = capacityBytes !== null && messageBytes > capacityBytes;
  const canCheckRisk = cover !== null && messageBytes > 0 && !isOverCapacity;
  return (
    <Card
      step="Step 02"
      title="Message"
      footer={
        <>
          <span className="inline-stats" id="hide-message-usage">
            {capacityBytes !== null
              ? `${formatBytes(messageBytes)} of ${formatBytes(capacityBytes)}`
              : formatBytes(messageBytes)}
          </span>
          {canCheckRisk && <RiskCheck cover={cover} messageBytes={messageBytes} method={method} />}
        </>
      }
    >
      <Field
        id={FIELD_IDS.message}
        label="Secret message"
        hint="Ctrl+Enter (⌘+Enter on a Mac) hides it without leaving the box."
        error={error ?? null}
      >
        {(describedBy) => (
          <textarea
            id={FIELD_IDS.message}
            className="input textarea"
            rows={6}
            value={message}
            placeholder="Write the message you want to hide…"
            onChange={(event) => onMessageChange(event.target.value)}
            onKeyDown={submitOnModifiedEnter}
            aria-describedby={describedBy ? `${describedBy} hide-message-usage` : "hide-message-usage"}
            aria-invalid={error ? true : undefined}
          />
        )}
      </Field>
      {capacityBytes !== null && (
        <Meter
          label="Space used"
          value={capacityBytes > 0 ? messageBytes / capacityBytes : 1}
          valueText={`${formatBytes(messageBytes)} of ${formatBytes(capacityBytes)}`}
          tone={isOverCapacity ? "danger" : "neutral"}
        />
      )}
    </Card>
  );
}

/** Long messages push the submit button off screen; Ctrl/⌘+Enter is the usual shortcut for sending from a text box. */
function submitOnModifiedEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
  event.preventDefault();
  event.currentTarget.form?.requestSubmit();
}

function RiskCheck({ cover, messageBytes, method }: { cover: File; messageBytes: number; method: KeyMethod }) {
  const check = useRequest<Preflight>();
  const [checked, setChecked] = useState<{ cover: File; method: KeyMethod; bytes: number } | null>(null);
  const isForThisCover = checked?.cover === cover && checked.method === method;
  const isStale = checked?.bytes !== messageBytes;
  const result = check.state.status === "success" && isForThisCover ? check.state.data : null;

  return (
    <div className="inline-check">
      {result && (
        <span role="status" className="inline-check">
          <StatusBadge status={RISK_PRESENTATION[result.risk.level]} value={formatProbability(result.risk.probability)} />
          {isStale && <span>Message changed</span>}
        </span>
      )}
      {check.state.status === "error" && <span role="alert">{check.state.error.message}</span>}
      <Button
        variant="secondary"
        size="sm"
        icon="gauge"
        isLoading={check.state.status === "loading"}
        loadingLabel="Checking…"
        onClick={() => {
          setChecked({ cover, method, bytes: messageBytes });
          void check.run((signal) => api.preflight(cover, messageBytes, method, signal));
        }}
      >
        {result ? "Check again" : "Check detection risk"}
      </Button>
    </div>
  );
}

interface PasswordFieldsProps {
  password: string;
  confirmPassword: string;
  onPasswordChange: (value: string) => void;
  onConfirmChange: (value: string) => void;
  errors: HideFormErrors;
}

function PasswordFields({ password, confirmPassword, onPasswordChange, onConfirmChange, errors }: PasswordFieldsProps) {
  const isShort = password.length > 0 && password.length < RECOMMENDED_PASSWORD_LENGTH;
  return (
    <div className="stack">
      <div className="grid-2">
        <Field id={FIELD_IDS.password} label="Password" error={errors.password ?? null}>
          {(describedBy) => (
            <PasswordInput
              id={FIELD_IDS.password}
              value={password}
              onChange={onPasswordChange}
              describedBy={describedBy ? `${describedBy} hide-password-advice` : "hide-password-advice"}
              isInvalid={Boolean(errors.password)}
              autoComplete="new-password"
            />
          )}
        </Field>
        <Field id={FIELD_IDS.confirmPassword} label="Confirm password" error={errors.confirmPassword ?? null}>
          {(describedBy) => (
            <PasswordInput
              id={FIELD_IDS.confirmPassword}
              value={confirmPassword}
              onChange={onConfirmChange}
              describedBy={describedBy}
              isInvalid={Boolean(errors.confirmPassword)}
              autoComplete="new-password"
            />
          )}
        </Field>
      </div>
      <p className="field__hint" id="hide-password-advice">
        {isShort
          ? `Short passwords can be guessed. Use ${RECOMMENDED_PASSWORD_LENGTH}+ characters; a few unrelated words work well.`
          : "Share the password with the recipient through a different channel than the image."}
      </p>
    </div>
  );
}

interface RecipientKeyFieldProps {
  value: string;
  onChange: (value: string) => void;
  onCheck: () => void;
  onUseExample: () => void;
  check: RequestState<PublicKeyInfo>;
  error: string | undefined;
}

function RecipientKeyField({ value, onChange, onCheck, onUseExample, check, error }: RecipientKeyFieldProps) {
  return (
    <div className="stack">
      <Field
        id={FIELD_IDS.recipientKey}
        label="Recipient's public key"
        hint={
          <>
            PEM, Base64 or hex. The recipient can create one on the <Link to="/keys">Keys</Link> page.
          </>
        }
        error={error ?? null}
      >
        {(describedBy) => (
          <textarea
            id={FIELD_IDS.recipientKey}
            className="input textarea textarea--mono"
            rows={3}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onBlur={() => value.trim() && check.status === "idle" && onCheck()}
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            spellCheck={false}
          />
        )}
      </Field>
      <div className="inline-action">
        <span className="text-muted">No key to hand?</span>
        <Button variant="ghost" size="sm" icon="key" onClick={onUseExample} disabled={check.status === "loading"}>
          Use the example key (testing only)
        </Button>
      </div>
      {check.status === "loading" && <p className="text-muted">Checking key…</p>}
      {check.status === "success" && check.data.is_example_key && (
        <Alert tone="warning" title="This is the example key" live>
          <p>
            Everyone has its private key, so anyone can read a message hidden with it. Use it only to try the app;
            reveal the result with <em>Use the example private key</em> on the Reveal page.
          </p>
        </Alert>
      )}
      {check.status === "success" && !check.data.is_example_key && (
        <Alert tone="success" title="Valid public key" live>
          Fingerprint <code className="fingerprint">{check.data.fingerprint}</code>. Confirm it with the recipient (in
          person or by phone) so you know the key really is theirs.
        </Alert>
      )}
    </div>
  );
}

interface HideResultProps {
  cover: File;
  result: HiddenImage;
  usedPassword: boolean;
  usedExampleKey: boolean;
  onStartOver: () => void;
}

function HideResult({ cover, result, usedPassword, usedExampleKey, onStartOver }: HideResultProps) {
  const [hasDownloaded, setHasDownloaded] = useState(false);
  useWarnBeforeUnload(!hasDownloaded);
  const tips = usedPassword
    ? [...SENDING_TIPS, "Share the password through a different channel than the image."]
    : SENDING_TIPS;
  return (
    <>
      <PageHeader
        eyebrow="Send"
        art={<ToolArt name="hide" isAmbient />}
        title="Your message is hidden"
        description="Download the new image and send it to the recipient. Only the password or their private key can reveal the message."
      />
      <PageBody isNarrow>
        <div className="stack-lg">
          <Alert tone="success" title="Encrypted and hidden" live>
            The two images below should look identical.
          </Alert>
          {usedExampleKey && (
            <Alert tone="warning" title="Hidden with the example key">
              <p>
                Anyone can read this message, so don&apos;t send it anywhere real. To see it work, open the{" "}
                <Link to="/reveal">Reveal</Link> page and choose <em>Use the example private key</em>.
              </p>
            </Alert>
          )}
          <Card
            title="Result"
            footer={
              <>
                <span className="inline-stats">
                  <span>{result.filename}</span>
                  <span>{formatBytes(result.blob.size)}</span>
                </span>
                <div className="actions">
                  <Button variant="ghost" size="sm" onClick={onStartOver}>
                    Hide another
                  </Button>
                  <DownloadButton
                    variant="primary"
                    contents={result.blob}
                    filename={result.filename}
                    label={`Download ${result.filename}`}
                    onDownload={() => setHasDownloaded(true)}
                  />
                </div>
              </>
            }
          >
            <div className="compare">
              <figure>
                <div className="image-frame">
                  <BlobImage blob={cover} alt="Original cover" />
                </div>
                <figcaption>Original</figcaption>
              </figure>
              <figure>
                <div className="image-frame image-frame--sweep">
                  <BlobImage blob={result.blob} alt="Cover with the message hidden in it" />
                </div>
                <figcaption>With hidden message</figcaption>
              </figure>
            </div>
            <p className="text-muted">
              It downloads as <strong>{result.filename}</strong>, the same name as your photo, so the name gives
              nothing away. If the original is in the same folder, your browser may save it as &ldquo;(1)&rdquo;:
              send the file you just downloaded, not the original.
            </p>
          </Card>
          <Card title="Before you send it">
            <ul className="check-list">
              {tips.map((tip) => (
                <li key={tip}>
                  <Icon name="check" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </PageBody>
    </>
  );
}
