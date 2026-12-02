import { useId, useRef, useState, type ChangeEvent } from "react";
import { Button, Input } from "@shoptify/ui";
import { api } from "../lib/api";
import { ErrorAlert } from "./ErrorAlert";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return `Tệp "${file.name}" không đúng định dạng. Chỉ nhận ảnh PNG, JPEG hoặc WEBP (không nhận SVG).`;
  }
  if (file.size <= 0) {
    return `Tệp "${file.name}" không có dữ liệu.`;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `Tệp "${file.name}" vượt quá dung lượng tối đa 2MB.`;
  }
  return null;
}

export interface SingleImageUploadProps {
  label?: string;
  url: string;
  onChange: (nextUrl: string) => void;
  urlPlaceholder?: string;
  previewAlt?: string;
  disabled?: boolean;
}

export function SingleImageUpload({
  label = "Ảnh đại diện",
  url,
  onChange,
  urlPlaceholder = "https://... hoặc tải ảnh từ máy",
  previewAlt = "Ảnh xem trước",
  disabled = false,
}: SingleImageUploadProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<unknown>(null);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const clientError = validateImageFile(file);
    if (clientError) {
      setUploadError(clientError);
      return;
    }

    setUploadError(null);
    setUploading(true);
    try {
      const uploaded = await api.uploadImage(file);
      onChange(uploaded.url);
    } catch (err) {
      setUploadError(err);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-[var(--space-3)]">
      <div className="flex flex-col gap-[var(--space-2)]">
        <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
          {label}
        </span>

        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          disabled={disabled || uploading}
          onChange={handleFileChange}
        />

        <div className="flex flex-wrap items-center gap-[var(--space-2)]">
          <Button
            variant="secondary"
            loading={uploading}
            disabled={disabled || uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? "Đang tải ảnh lên..." : "Chọn ảnh tải lên"}
          </Button>
          {url.trim() && (
            <Button
              variant="danger"
              size="sm"
              disabled={disabled || uploading}
              onClick={() => {
                setUploadError(null);
                onChange("");
              }}
            >
              Xóa ảnh
            </Button>
          )}
        </div>

        <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
          Hỗ trợ PNG, JPEG, WEBP (tối đa 2MB).
        </p>
      </div>

      {uploadError != null && <ErrorAlert error={uploadError} />}

      <Input
        label="Hoặc nhập đường dẫn ảnh"
        placeholder={urlPlaceholder}
        value={url}
        disabled={disabled || uploading}
        onChange={(e) => {
          setUploadError(null);
          onChange(e.target.value);
        }}
      />

      {url.trim() && (
        <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)]">
          <img
            src={url.trim()}
            alt={previewAlt}
            className="h-44 w-full object-cover"
          />
        </div>
      )}
    </div>
  );
}

export interface MultiImageUploadProps {
  urls: string[];
  onChange: (nextUrls: string[]) => void;
  disabled?: boolean;
}

export function MultiImageUpload({
  urls,
  onChange,
  disabled = false,
}: MultiImageUploadProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<unknown>(null);

  const handleFilesChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    for (const file of files) {
      const errMsg = validateImageFile(file);
      if (errMsg) {
        setUploadError(errMsg);
        return;
      }
    }

    setUploadError(null);
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const res = await api.uploadImage(file);
        uploadedUrls.push(res.url);
      }
      onChange([...urls, ...uploadedUrls]);
    } catch (err) {
      setUploadError(err);
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = (index: number) => {
    onChange(urls.filter((_, idx) => idx !== index));
  };

  return (
    <div className="flex flex-col gap-[var(--space-3)]">
      <div className="flex flex-col gap-[var(--space-2)]">
        <span className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
          Tải ảnh sản phẩm lên
        </span>

        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          className="sr-only"
          disabled={disabled || uploading}
          onChange={handleFilesChange}
        />

        <div className="flex flex-wrap items-center gap-[var(--space-2)]">
          <Button
            variant="secondary"
            loading={uploading}
            disabled={disabled || uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? "Đang tải ảnh lên..." : "Chọn ảnh từ thiết bị"}
          </Button>
          <span className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Hỗ trợ PNG, JPEG, WEBP (tối đa 2MB mỗi ảnh).
          </span>
        </div>
      </div>

      {uploadError != null && <ErrorAlert error={uploadError} />}

      {urls.length > 0 && (
        <div className="grid grid-cols-2 gap-[var(--space-3)] sm:grid-cols-4">
          {urls.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="flex flex-col overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)]"
            >
              <img
                src={url}
                alt={`Ảnh sản phẩm ${idx + 1}`}
                className="h-24 w-full object-cover"
              />
              <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-1)]">
                <Button
                  variant="danger"
                  size="sm"
                  fullWidth
                  disabled={disabled || uploading}
                  onClick={() => handleRemove(idx)}
                >
                  Xóa
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
