import { camelCaseObject, getConfig } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { convertObjectToSnakeCase } from '../../utils';

const getApiBaseUrl = () => getConfig().STUDIO_BASE_URL;
export const getCourseDetailsApiUrl = (courseId) => `${getApiBaseUrl()}/api/contentstore/v1/course_details/${courseId}`;
export const getCourseSettingsApiUrl = (courseId) => `${getApiBaseUrl()}/api/contentstore/v1/course_settings/${courseId}`;
export const getUploadAssetsUrl = (courseId) => `${getApiBaseUrl()}/assets/${courseId}/`;

/**
 * Get course details.
 * @param {string} courseId
 * @returns {Promise<Object>}
 */
export async function getCourseDetails(courseId) {
  const { data } = await getAuthenticatedHttpClient().get(
    `${getCourseDetailsApiUrl(courseId)}`,
  );
  return camelCaseObject(data);
}

/**
 * Update course details.
 * @param {string} courseId
 * @param {object} details
 * @returns {Promise<Object>}
 */
export async function updateCourseDetails(courseId, details) {
  const { data } = await getAuthenticatedHttpClient().put(
    `${getCourseDetailsApiUrl(courseId)}`,
    convertObjectToSnakeCase(details, true),
  );
  return camelCaseObject(data);
}

/**
 * Get course settings.
 * @param {string} courseId
 * @returns {Promise<Object>}
 */
export async function getCourseSettings(courseId) {
  const { data } = await getAuthenticatedHttpClient().get(
    `${getCourseSettingsApiUrl(courseId)}`,
  );
  return camelCaseObject(data);
}

// FutureX: the course meta (English name, mandatory flag) lives on the LMS (futurex-openedx-extensions).
export const getCourseMetaApiUrl = (courseId) => `${getConfig().LMS_BASE_URL}/api/fx/courses/v1/meta/${courseId}/`;

/**
 * Get the FutureX course meta.
 * @param {string} courseId
 * @returns {Promise<Object>} {level, learning_mode, title_en, is_mandatory}
 */
export async function getCourseMeta(courseId) {
  const { data } = await getAuthenticatedHttpClient().get(getCourseMetaApiUrl(courseId));
  return data;
}

/**
 * Update the FutureX course meta. All four keys are sent; level and learning_mode are required.
 * @param {string} courseId
 * @param {object} meta {level, learning_mode, title_en, is_mandatory}
 * @returns {Promise<Object>}
 */
export async function updateCourseMeta(courseId, meta) {
  const { data } = await getAuthenticatedHttpClient().put(getCourseMetaApiUrl(courseId), meta);
  return data;
}
