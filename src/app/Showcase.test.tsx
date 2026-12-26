import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../components/Button';
import { App } from './Showcase';

const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

afterEach(() => {
  cleanup();
  if (clipboardDescriptor) {
    Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
  } else {
    Reflect.deleteProperty(navigator, 'clipboard');
  }
});

function mockClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
}

describe('品牌与组件预览', () => {
  it('挂载一个主区域、标题、品牌素材及默认台词', () => {
    render(<App />);

    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'InkLayer' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'InkLayer 完整连笔字标' })).toBeTruthy();
    expect(screen.getByDisplayValue('灯塔亮了。')).toBeTruthy();
    expect(screen.getByText('灯塔亮了。')).toBeTruthy();
  });

  it('实时更新台词，纯空格时关联错误并禁用复制，恢复可用', () => {
    render(<App />);
    const input = screen.getByRole<HTMLInputElement>('textbox', { name: '示例台词' });
    const copy = screen.getByRole<HTMLButtonElement>('button', { name: '复制台词' });
    const preview = within(screen.getByRole('region', { name: '暖金独白' }));

    fireEvent.change(input, { target: { value: '我们回去吧。' } });
    expect(preview.getByText('我们回去吧。')).toBeTruthy();

    fireEvent.change(input, { target: { value: '   ' } });
    const error = screen.getByRole('alert');
    expect(error.textContent).toBe('请输入台词');
    expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(error.id);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(copy.disabled).toBe(true);
    expect(preview.getByText('等待输入台词')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '恢复示例' }));
    expect(input.value).toBe('灯塔亮了。');
    expect(preview.getByText('灯塔亮了。')).toBeTruthy();
    expect(copy.disabled).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('通过图标按钮切换台词显隐和操作名称', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: '隐藏预览' }));
    expect(screen.queryByText('灯塔亮了。')).toBeNull();
    expect(screen.getByText('预览已隐藏')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '显示预览' }));
    expect(screen.getByText('灯塔亮了。')).toBeTruthy();
  });

  it('写入原始台词并反馈复制成功', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeText);
    render(<App />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: ' 灯还亮着。 ' } });

    fireEvent.click(screen.getByRole('button', { name: '复制台词' }));

    expect(writeText).toHaveBeenCalledWith(' 灯还亮着。 ');
    expect(await within(screen.getByRole('status')).findByText('台词已复制。')).toBeTruthy();
  });

  it('复制失败时显示中文反馈并保留台词以便重试', async () => {
    mockClipboard(vi.fn().mockRejectedValue(new Error('Clipboard denied')));
    render(<App />);
    const input = screen.getByRole<HTMLInputElement>('textbox');
    const copy = screen.getByRole<HTMLButtonElement>('button', { name: '复制台词' });
    fireEvent.change(input, { target: { value: '别关灯。' } });

    fireEvent.click(copy);

    expect(await screen.findByText('复制失败，请重试或手动复制。')).toBeTruthy();
    expect(input.value).toBe('别关灯。');
    expect(copy.disabled).toBe(false);
  });

  it('禁用按钮不触发事件，默认类型为 button', () => {
    const activate = vi.fn();
    render(
      <Button disabled onClick={activate}>
        禁用样例
      </Button>,
    );
    const button = screen.getByRole<HTMLButtonElement>('button', { name: '禁用样例' });

    fireEvent.click(button);

    expect(activate).not.toHaveBeenCalled();
    expect(button.type).toBe('button');
  });
});
