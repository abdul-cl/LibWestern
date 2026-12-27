// @vitest-environment jsdom
import '../../setup-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import { describe, expect, test } from 'vitest';
import OnlyFor from '@/components/study/OnlyFor';
import StudyChip from '@/components/study/StudyChip';
import { PROGRAMS } from '@/data/programs';

const chip = () => screen.getByRole('button', { name: /^Your program/ });

describe('the program chip', () => {
  test('asks what someone studies, takes more than one answer, and says them', async () => {
    const user = userEvent.setup();
    render(createElement(StudyChip));
    expect(chip().textContent).toBe('Your program');
    await user.click(chip());
    expect(screen.getByRole('dialog', { name: 'What do you study?' })).toBeTruthy();
    const [first, second] = PROGRAMS;
    await user.click(screen.getByRole('button', { name: first.name }));
    expect(chip().textContent).toBe(first.name);
    expect(screen.getByRole('button', { name: first.name, pressed: true })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: second.name }));
    expect(chip().textContent).toBe('2 programs');
    await user.click(screen.getByRole('button', { name: first.name }));
    await user.click(screen.getByRole('button', { name: "I'm a graduate student" }));
    expect(chip().textContent).toBe(`${second.name}, graduate`);
    expect(chip().getAttribute('aria-label')).toBe(`Your program, ${second.name}, graduate`);
  });
});

describe('a place kept for some students', () => {
  test('says for whom, and one press says you are one of them', async () => {
    const user = userEvent.setup();
    render(createElement('div', null, createElement(StudyChip), createElement(OnlyFor, { keptFor: { who: 'Social Science undergraduates', access: { programs: ['social-science'], level: 'undergraduate' } } })));
    expect(screen.getByText('Only for Social Science undergraduates')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: "That's me, I'm one of the Social Science undergraduates" }));
    expect(chip().textContent).toBe('Social Science');
  });

  test('at the keyboard, that leads back to the title of the place, not to nowhere', async () => {
    const user = userEvent.setup();
    render(createElement('section', null, createElement('h2', { tabIndex: -1 }, 'Law'), createElement(OnlyFor, { keptFor: { who: 'law students', access: { programs: ['law'] } } })));
    await user.tab();
    await user.keyboard('{Enter}');
    expect(document.activeElement?.textContent).toBe('Law');
  });

  test('has no such button where what people study does not decide it', () => {
    render(createElement(OnlyFor, { keptFor: { who: 'people with children' } }));
    expect(screen.queryByRole('button')).toBeNull();
  });
});
