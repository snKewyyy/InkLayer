import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from './App';
import { decodeImage, ImportError } from '../assets/image';
import { createEditorStore } from '../editor/store';
import { monologue } from '../editor/testing/lighthouse';

vi.mock('../assets/image', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../assets/image')>()),
  decodeImage: vi.fn(),
}));
const decode = vi.mocked(decodeImage);
const portrait = { width: 1024, height: 1536, url: 'blob:portrait' };
const landscape = { width: 1536, height: 1024, url: 'blob:landscape' };
const file = new File(['test'], '灯塔.夜景.png');
const select = (image: File = file) =>
  fireEvent.change(screen.getByLabelText('打开本地图片'), { target: { files: [image] } });
const drop = (...images: File[]) =>
  fireEvent.drop(screen.getByLabelText('画布'), {
    dataTransfer: { files: images, types: ['Files'] },
  });
function start() {
  const revoke = vi.fn();
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override revokeObjectURL = revoke;
    },
  );
  const store = createEditorStore();
  const page = render(<App store={store} />);
  return { store, page, revoke };
}
afterEach(() => {
  cleanup();
  decode.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('选择、拖入和重选同名文件，替换和卸载各释放一次', async () => {
  const { store, page, revoke } = start();
  decode.mockResolvedValueOnce(portrait).mockResolvedValueOnce(landscape);
  select();
  await screen.findByText('尺寸 1024 × 1536');
  expect(store.getState().project?.name).toBe('灯塔.夜景');
  expect(screen.getByAltText(file.name).getAttribute('src')).toBe(portrait.url);
  expect(revoke).not.toHaveBeenCalled();
  drop(file);
  await screen.findByText('尺寸 1536 × 1024');
  expect(revoke).toHaveBeenCalledWith(portrait.url);
  expect(JSON.stringify(store.getState())).not.toContain('blob:');
  page.unmount();
  expect(revoke).toHaveBeenCalledTimes(2);
  expect(revoke).toHaveBeenLastCalledWith(landscape.url);
});

it('坏图、多文件和取消换图不丢失原图、台词、选择与缩放', async () => {
  const { store, revoke } = start();
  decode
    .mockResolvedValueOnce(portrait)
    .mockRejectedValueOnce(new ImportError('损坏'))
    .mockResolvedValueOnce(landscape);
  select();
  await screen.findByText('尺寸 1024 × 1536');
  act(() => {
    store.dispatch({ type: 'addText', layer: monologue });
    store.dispatch({ type: 'viewport', viewport: { scale: 2, panX: 1, panY: 0 } });
  });
  const before = store.getState();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  drop(file, file);
  await screen.findByText('一次只能导入一张图片。');
  select();
  await screen.findByText('损坏');
  expect(confirm).not.toHaveBeenCalled();
  await act(async () => {
    select();
  });
  expect(confirm).toHaveBeenCalledOnce();
  expect(store.getState()).toBe(before);
  expect(screen.getByAltText(file.name).getAttribute('src')).toBe(portrait.url);
  expect(revoke.mock.calls).toEqual([[landscape.url]]);
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: '台词编辑' }).value).toBe(
    monologue.text,
  );
});

it('较早的慢请求即使最后完成也不能覆盖新图', async () => {
  const { store, revoke } = start();
  let finish!: (value: typeof portrait) => void;
  decode
    .mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    )
    .mockResolvedValueOnce(landscape);
  select();
  select();
  await screen.findByText('尺寸 1536 × 1024');
  expect(decode.mock.calls[0]?.[1].aborted).toBe(true);
  await act(async () => finish(portrait));
  expect(store.getState().project?.canvas.width).toBe(1536);
  expect(revoke.mock.calls).toEqual([[portrait.url]]);
  act(() => {
    store.dispatch({ type: 'close' });
  });
  expect(revoke.mock.calls).toEqual([[portrait.url], [landscape.url]]);
  expect(screen.getByText('将插画拖到这里')).toBeTruthy();
});

it('建档失败时释放候选图片', async () => {
  const { store, revoke } = start();
  decode.mockResolvedValueOnce({ ...portrait, width: 0 });
  select();
  await screen.findByRole('alert');
  expect(store.getState().project).toBeNull();
  expect(revoke).toHaveBeenCalledWith(portrait.url);
});
