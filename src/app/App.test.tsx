import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createEditorStore } from '../editor/store';
import { monologue, openLighthouse } from '../editor/testing/lighthouse';
import { afterEach, it, expect } from 'vitest';
import { App } from './App';
function resize(width: number) {
  window.innerWidth = width;
  fireEvent(window, new Event('resize'));
}
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const click = (name: string) => fireEvent.click(button(name));
it('标题、尺寸和台词跟随工程，切换面板不会写入工程', () => {
  resize(1440);
  const store = createEditorStore();
  render(<App store={store} />);
  expect(screen.getByText('未命名工程')).toBeTruthy();
  click('收起图层面板');
  act(() => {
    store.dispatch(openLighthouse);
    store.dispatch({ type: 'addText', layer: monologue });
  });
  expect(screen.getByText('灯塔')).toBeTruthy();
  expect(screen.getByText('尺寸 1024 × 1536')).toBeTruthy();
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: '台词编辑' }).value).toBe(
    monologue.text,
  );
  const state = store.getState();
  click('专注模式');
  click('退出专注模式');
  expect(store.getState()).toBe(state);
  act(() => {
    store.dispatch({ type: 'rename', name: '黄昏' });
    store.dispatch({ type: 'select', id: null });
  });
  expect(screen.getByText('黄昏')).toBeTruthy();
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: '台词编辑' }).value).toBe('');
  act(() => {
    store.dispatch({ type: 'close' });
  });
  expect(screen.getByText('未命名工程')).toBeTruthy();
  expect(screen.getByText('尺寸 —')).toBeTruthy();
  expect(button('展开图层面板')).toBeTruthy();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  resize(1440);
});
it('桌面空态及分组', () => {
  resize(1440);
  render(<App />);
  expect(screen.getByText('将插画拖到这里')).toBeTruthy();
  expect(button('选择图片').disabled).toBe(false);
  for (const name of ['添加文字', '保存工程', '导出']) expect(button(name).disabled).toBe(true);
  click('预设');
  click('排版');
  expect(screen.getByText('暂无可用预设')).toBeTruthy();
  expect(screen.getByText('选择文字图层后调整排版')).toBeTruthy();
});
it('独立折叠并从专注模式恢复', () => {
  resize(1280);
  render(<App />);
  click('收起图层面板');
  click('收起属性面板');
  click('展开属性面板');
  click('收起台词');
  click('专注模式');
  expect(screen.queryByRole('complementary')).toBeNull();
  click('退出专注模式');
  expect(button('展开图层面板')).toBeTruthy();
  expect(button('收起属性面板')).toBeTruthy();
  click('展开台词');
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: '台词编辑' }).disabled).toBe(
    true,
  );
});
it('紧凑模式与桌面偏好独立', () => {
  resize(1440);
  render(<App />);
  resize(1024);
  expect(button('展开图层面板')).toBeTruthy();
  resize(1180);
  expect(button('收起图层面板')).toBeTruthy();
});
it('窄屏抽屉互斥，取消后归还焦点', () => {
  resize(390);
  render(<App />);
  const dialog = document.querySelector<HTMLDialogElement>('#drawer')!;
  let trigger: Element | null = null;
  dialog.showModal = () => {
    trigger = document.activeElement;
    dialog.open = true;
    within(dialog).getByLabelText('关闭面板').focus();
  };
  dialog.close = () => {
    dialog.open = false;
    if (trigger instanceof HTMLElement) trigger.focus();
  };
  const left = button('展开图层面板');
  left.focus();
  fireEvent.click(left);
  expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('图层面板');
  fireEvent(dialog, new Event('cancel', { cancelable: true }));
  expect(document.activeElement).toBe(left);
  click('展开属性面板');
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  resize(960);
  expect(dialog.open).toBe(false);
});
