import React from 'react';
import { initializeMockApp } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { IntlProvider, injectIntl } from '@edx/frontend-platform/i18n';
import { AppProvider } from '@edx/frontend-platform/react';
import {
  act, render, waitFor, fireEvent,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';

import initializeStore from '../store';
import { executeThunk } from '../utils';
import { courseDetailsMock, courseSettingsMock } from './__mocks__';
import { getCourseDetailsApiUrl, getCourseMetaApiUrl, getCourseSettingsApiUrl } from './data/api';
import { updateCourseDetailsQuery } from './data/thunks';
import { DATE_FORMAT } from '../constants';
import creditMessages from './credit-section/messages';
import pacingMessages from './pacing-section/messages';
import basicMessages from './basic-section/messages';
import scheduleMessages from './schedule-section/messages';
import licenseMessages from './license-section/messages';
import genericMessages from '../generic/help-sidebar/messages';
import messages from './messages';
import videoMessages from './introducing-section/introduction-video/messages';
import ScheduleAndDetails from '.';

let axiosMock;
let store;
const courseId = '123';
const courseMetaMock = {
  level: 'beginner', learning_mode: null, title_en: 'Old name', is_mandatory: false,
};

// Mock the tinymce lib
jest.mock('@tinymce/tinymce-react', () => {
  const originalModule = jest.requireActual('@tinymce/tinymce-react');
  return {
    __esModule: true,
    ...originalModule,
    Editor: () => 'foo bar',
  };
});

jest.mock('../editors/sharedComponents/TinyMceWidget', () => ({
  __esModule: true, // Required to mock a default export
  default: () => <div>Widget</div>,
  prepareEditorRef: jest.fn(() => ({
    refReady: true,
    setEditorRef: jest.fn().mockName('prepareEditorRef.setEditorRef'),
  })),
}));

// Mock the TextareaAutosize component
jest.mock('react-textarea-autosize', () => jest.fn((props) => (
  <textarea {...props} onFocus={() => {}} onBlur={() => {}} />
)));

const RootWrapper = () => (
  <AppProvider store={store}>
    <IntlProvider locale="en" messages={{}}>
      <ScheduleAndDetails intl={injectIntl} courseId={courseId} />
    </IntlProvider>
  </AppProvider>
);

describe('<ScheduleAndDetails />', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 3,
        username: 'abc123',
        administrator: true,
        roles: [],
      },
    });

    store = initializeStore();
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());
    axiosMock
      .onGet(getCourseDetailsApiUrl(courseId))
      .reply(200, courseDetailsMock);
    axiosMock
      .onGet(getCourseSettingsApiUrl(courseId))
      .reply(200, courseSettingsMock);
    axiosMock
      .onPut(getCourseDetailsApiUrl(courseId))
      .reply(200);
    axiosMock
      .onGet(getCourseMetaApiUrl(courseId))
      .reply(200, courseMetaMock);
  });
  afterEach(() => {
    axiosMock.reset();
  });

  it('should render without errors', async () => {
    const { getByText, getByRole, getAllByText } = render(<RootWrapper />);
    await waitFor(() => {
      const scheduleAndDetailElements = getAllByText(messages.headingTitle.defaultMessage);
      const scheduleAndDetailTitle = scheduleAndDetailElements[0];
      expect(
        getByText(pacingMessages.pacingTitle.defaultMessage),
      ).toBeInTheDocument();
      expect(scheduleAndDetailTitle).toBeInTheDocument();
      expect(
        getByText(basicMessages.basicTitle.defaultMessage),
      ).toBeInTheDocument();
      expect(
        getByText(creditMessages.creditTitle.defaultMessage),
      ).toBeInTheDocument();
      expect(
        getByText(scheduleMessages.scheduleTitle.defaultMessage),
      ).toBeInTheDocument();
      expect(
        getByRole('navigation', {
          name: genericMessages.sidebarTitleOther.defaultMessage,
        }),
      ).toBeInTheDocument();
    });
  });

  it('should not render the licence section even when licensing is enabled', async () => {
    axiosMock
      .onGet(getCourseSettingsApiUrl(courseId))
      .reply(200, { ...courseSettingsMock, licensingEnabled: true });

    const { getByText, queryByText } = render(<RootWrapper />);
    await waitFor(() => {
      expect(getByText(scheduleMessages.scheduleTitle.defaultMessage)).toBeInTheDocument();
      expect(getByText(basicMessages.basicTitle.defaultMessage)).toBeInTheDocument();
      expect(queryByText(licenseMessages.licenseTitle.defaultMessage)).not.toBeInTheDocument();
    });
  });

  it('should hide credit section with condition', async () => {
    const updatedResponse = {
      ...courseSettingsMock,
      creditEligibilityEnabled: false,
      isCreditCourse: false,
    };
    axiosMock
      .onGet(getCourseSettingsApiUrl(courseId))
      .reply(200, updatedResponse);

    const { queryAllByText } = render(<RootWrapper />);
    await waitFor(() => {
      expect(
        queryAllByText(creditMessages.creditTitle.defaultMessage).length,
      ).toBe(0);
    });
  });

  it('should show save alert onChange ', async () => {
    const { getAllByPlaceholderText, getByText } = render(
      <RootWrapper />,
    );
    let inputs;
    await waitFor(() => {
      inputs = getAllByPlaceholderText(DATE_FORMAT.toLocaleUpperCase());
    });
    fireEvent.change(inputs[0], { target: { value: '06/16/2023' } });

    expect(
      getByText(messages.alertWarning.defaultMessage),
    ).toBeInTheDocument();
  });

  it('should display a success message when course details saves', async () => {
    const { getByText } = render(<RootWrapper />);
    await waitFor(() => {
      executeThunk(updateCourseDetailsQuery(courseId, 'DaTa'), store.dispatch);
    });
    expect(getByText(messages.alertSuccess.defaultMessage)).toBeInTheDocument();
  });

  it('should display an error when GET CourseDetails fails', async () => {
    axiosMock
      .onGet(getCourseDetailsApiUrl(courseId))
      .reply(404, 'error');
    const { getByText } = render(<RootWrapper />);
    await waitFor(() => {
      expect(getByText(messages.alertLoadFail.defaultMessage)).toBeInTheDocument();
    });
  });

  it('should display an error when GET CourseSettings fails', async () => {
    axiosMock
      .onGet(getCourseSettingsApiUrl(courseId))
      .reply(404, 'error');
    const { getByText } = render(<RootWrapper />);
    await waitFor(() => {
      expect(getByText(messages.alertLoadFail.defaultMessage)).toBeInTheDocument();
    });
  });

  it('should display an error when PUT CourseDetails fails', async () => {
    axiosMock
      .onPut(getCourseDetailsApiUrl(courseId))
      .reply(404, 'error');
    const { getByText } = render(<RootWrapper />);
    await act(async () => {
      await executeThunk(updateCourseDetailsQuery(courseId, 'DaTa'), store.dispatch);
    });
    expect(getByText(messages.alertFail.defaultMessage)).toBeInTheDocument();
  });

  describe('introduction video', () => {
    const placeholder = videoMessages.courseIntroductionVideoPlaceholder.defaultMessage;

    it('should reduce a pasted YouTube link to its ID and allow saving', async () => {
      const { findByPlaceholderText, getByText } = render(<RootWrapper />);
      const input = await findByPlaceholderText(placeholder);
      fireEvent.change(input, { target: { value: 'https://youtu.be/dQw4w9WgXcQ?si=abc' } });

      await waitFor(() => expect(input).toHaveValue('dQw4w9WgXcQ'));
      expect(getByText(messages.buttonSaveText.defaultMessage).closest('button')).not.toBeDisabled();
    });

    it('should show an error and block saving for an invalid value', async () => {
      const { findByPlaceholderText, getByText } = render(<RootWrapper />);
      const input = await findByPlaceholderText(placeholder);
      fireEvent.change(input, { target: { value: 'https://vimeo.com/123' } });

      await waitFor(() => {
        expect(getByText(messages.errorMessage9.defaultMessage)).toBeInTheDocument();
      });
      expect(getByText(messages.buttonSaveText.defaultMessage).closest('button')).toBeDisabled();
    });
  });

  describe('course meta (English name, mandatory)', () => {
    const titleEnLabel = basicMessages.courseTitleEnLabel.defaultMessage;
    const mandatoryLabel = basicMessages.courseIsMandatoryLabel.defaultMessage;

    it('should load the English name and the mandatory flag', async () => {
      const { findByLabelText, getByLabelText, queryByText } = render(<RootWrapper />);
      expect(await findByLabelText(titleEnLabel)).toHaveValue('Old name');
      expect(getByLabelText(mandatoryLabel)).not.toBeChecked();
      expect(queryByText(messages.alertCourseMetaLoadFail.defaultMessage)).not.toBeInTheDocument();
    });

    it('should save the meta with the stock save, sending level and learning mode back unchanged', async () => {
      axiosMock
        .onPut(getCourseMetaApiUrl(courseId))
        .reply(200, { ...courseMetaMock, title_en: 'New name', is_mandatory: true });
      const { findByLabelText, getByLabelText, getByText } = render(<RootWrapper />);
      fireEvent.change(await findByLabelText(titleEnLabel), { target: { value: 'New name' } });
      fireEvent.click(getByLabelText(mandatoryLabel));
      expect(getByText(messages.alertWarning.defaultMessage)).toBeInTheDocument();

      fireEvent.click(getByText(messages.buttonSaveText.defaultMessage));

      await waitFor(() => {
        expect(axiosMock.history.put.filter(r => r.url === getCourseMetaApiUrl(courseId))).toHaveLength(1);
        expect(axiosMock.history.put.filter(r => r.url === getCourseDetailsApiUrl(courseId))).toHaveLength(1);
      });
      const metaRequest = axiosMock.history.put.find(r => r.url === getCourseMetaApiUrl(courseId));
      expect(JSON.parse(metaRequest.data)).toEqual({
        level: 'beginner', learning_mode: null, title_en: 'New name', is_mandatory: true,
      });
    });

    it('should send an empty English name as null', async () => {
      axiosMock.onPut(getCourseMetaApiUrl(courseId)).reply(200, { ...courseMetaMock, title_en: null });
      const { findByLabelText, getByText } = render(<RootWrapper />);
      fireEvent.change(await findByLabelText(titleEnLabel), { target: { value: '  ' } });
      fireEvent.click(getByText(messages.buttonSaveText.defaultMessage));

      await waitFor(() => {
        const metaRequest = axiosMock.history.put.find(r => r.url === getCourseMetaApiUrl(courseId));
        expect(JSON.parse(metaRequest.data).title_en).toBeNull();
      });
    });

    it('should show an error when PUT meta fails, and still run the stock save', async () => {
      axiosMock.onPut(getCourseMetaApiUrl(courseId)).reply(500, 'error');
      const { findByLabelText, getByText } = render(<RootWrapper />);
      fireEvent.change(await findByLabelText(titleEnLabel), { target: { value: 'New name' } });
      fireEvent.click(getByText(messages.buttonSaveText.defaultMessage));

      await waitFor(() => {
        expect(getByText(messages.alertCourseMetaSaveFail.defaultMessage)).toBeInTheDocument();
        expect(getByText(messages.alertSuccess.defaultMessage)).toBeInTheDocument();
      });
      expect(axiosMock.history.put.filter(r => r.url === getCourseDetailsApiUrl(courseId))).toHaveLength(1);
    });

    it('should not call PUT meta when the meta is unchanged', async () => {
      const { findAllByPlaceholderText, getByText } = render(<RootWrapper />);
      const inputs = await findAllByPlaceholderText(DATE_FORMAT.toLocaleUpperCase());
      fireEvent.change(inputs[0], { target: { value: '06/16/2023' } });
      fireEvent.click(getByText(messages.buttonSaveText.defaultMessage));

      await waitFor(() => {
        expect(axiosMock.history.put.filter(r => r.url === getCourseDetailsApiUrl(courseId))).toHaveLength(1);
      });
      expect(axiosMock.history.put.filter(r => r.url === getCourseMetaApiUrl(courseId))).toHaveLength(0);
    });

    it('should show an error and hide the fields when GET meta fails, keeping the page usable', async () => {
      axiosMock.onGet(getCourseMetaApiUrl(courseId)).reply(403, 'error');
      const { findByText, getByText, queryByLabelText } = render(<RootWrapper />);
      expect(await findByText(messages.alertCourseMetaLoadFail.defaultMessage)).toBeInTheDocument();
      expect(getByText(scheduleMessages.scheduleTitle.defaultMessage)).toBeInTheDocument();
      expect(queryByLabelText(titleEnLabel)).not.toBeInTheDocument();
    });
  });
});
