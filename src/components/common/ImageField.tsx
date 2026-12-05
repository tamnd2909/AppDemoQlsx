import React from 'react';
import { IMG_ASSETS } from '../../data/seedData';

interface ImageFieldProps {
  value: string;
  onChange?: (val: string) => void;
  readOnly?: boolean;
  label?: string;
  presetCategory?: 'mold' | 'part' | 'assembly' | 'product';
}

const PRESET_OPTIONS = [
  { label: 'Mẫu Khuôn dập', url: IMG_ASSETS.mold },
  { label: 'Mẫu Chi tiết tấm', url: IMG_ASSETS.part },
  { label: 'Mẫu Cụm khung hàn', url: IMG_ASSETS.assembly },
  { label: 'Mẫu Sản phẩm tủ', url: IMG_ASSETS.product },
];

export const ImageField: React.FC<ImageFieldProps> = ({
  value,
  onChange,
  readOnly = false,
  label = 'Hình ảnh',
  presetCategory = 'part',
}) => {
  const fallbackImg = IMG_ASSETS[presetCategory] || IMG_ASSETS.part;
  const displaySrc = value || fallbackImg;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onChange) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[12.5px] font-medium text-slate-700">{label}</label>
      <div className="flex items-start gap-3">
        <div className="w-20 h-16 rounded border border-slate-300 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
          <img
            src={displaySrc}
            alt={label}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = fallbackImg;
            }}
          />
        </div>

        {!readOnly && onChange && (
          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <select
                value={PRESET_OPTIONS.some((p) => p.url === value) ? value : ''}
                onChange={(e) => {
                  if (e.target.value) onChange(e.target.value);
                }}
                className="erp-select text-[12.5px]"
              >
                <option value="">Chọn ảnh mẫu công nghiệp...</option>
                {PRESET_OPTIONS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
              <label className="px-2.5 h-[34px] inline-flex items-center justify-center text-[12px] font-medium text-[#3265B4] bg-[#EBF3FC] border border-[#C8DDF3] rounded cursor-pointer hover:bg-[#dceafb] whitespace-nowrap shrink-0">
                Tải ảnh
                <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              </label>
            </div>
            <input
              type="text"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="Hoặc dán đường dẫn hình ảnh..."
              className="erp-input text-[12px]"
            />
          </div>
        )}
      </div>
    </div>
  );
};

export const ThumbImage: React.FC<{
  src: string;
  alt: string;
  fallbackType?: 'mold' | 'part' | 'assembly' | 'product';
  size?: 'sm' | 'md' | 'lg';
}> = ({ src, alt, fallbackType = 'part', size = 'sm' }) => {
  const fallback = IMG_ASSETS[fallbackType];
  const dims =
    size === 'lg' ? 'w-24 h-20' : size === 'md' ? 'w-14 h-11' : 'w-11 h-9';
  return (
    <div className={`${dims} rounded border border-slate-200 bg-slate-100 overflow-hidden shrink-0`}>
      <img
        src={src || fallback}
        alt={alt}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).src = fallback;
        }}
      />
    </div>
  );
};
