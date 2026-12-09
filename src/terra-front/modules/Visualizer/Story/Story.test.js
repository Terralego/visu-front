import React from 'react';
import { render, screen } from '@testing-library/react';
import Story from './Story';

const story = {
  slides: [
    { title: 'First', content: '', legends: [] },
    { title: 'Second', content: '', legends: [] },
  ],
};

describe('Story', () => {
  it('starts on the first slide by default', () => {
    render(<Story story={story} />);
    expect(screen.getByText('First')).toBeTruthy();
  });

  it('starts on the step given by the URL', () => {
    const onStepChange = vi.fn();
    render(<Story story={story} initialStep={1} onStepChange={onStepChange} />);
    expect(screen.getByText('Second')).toBeTruthy();
    expect(onStepChange).toHaveBeenCalledWith(1, undefined);
  });

  it.each([[5], [-1], [Number.NaN]])('falls back to the first slide for step %s', initialStep => {
    render(<Story story={story} initialStep={initialStep} />);
    expect(screen.getByText('First')).toBeTruthy();
  });
});
