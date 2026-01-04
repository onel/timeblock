let timeBlocks = [];
let editingEventId = null;
let currentDate = null; // Track the current date being displayed

// Color palette - Tailwind CSS 200 variants
const eventColors = [
    '#bfdbfe',  // blue-200
    '#c7d2fe',  // indigo-200
    '#ddd6fe',  // violet-200
    '#e9d5ff',  // purple-200
    '#f5d0fe',  // fuchsia-200
    '#fbcfe8',  // pink-200
    '#fecdd3',  // rose-200
    '#fed7aa',  // orange-200
    '#fde68a',  // amber-200
    '#fef08a',  // yellow-200
    '#d9f99d',  // lime-200
    '#bbf7d0',  // green-200
    '#a7f3d0',  // emerald-200
    '#99f6e4',  // teal-200
    '#a5f3fc',  // cyan-200
    '#bae6fd',  // sky-200
];

// Drag-to-create variables
let isDragging = false;
let dragStartSlot = null; // Slot number (0-47, each slot is 30 minutes)
let dragCurrentSlot = null;
let dragPreview = null;
let previewColor = null; // Color for the event being created

// Drag-to-move variables
let isDraggingEvent = false;
let draggingEvent = null;
let dragOffsetY = 0;
let eventDragMoved = false; // Track if event actually moved

// Resize variables
let isResizing = false;
let resizingEvent = null;

// Calendar Configuration Constants
const SLOT_DURATION = 30; // minutes per slot
const SLOTS_PER_HOUR = 2;
const START_HOUR = 6; // Day starts at 6 AM
const END_HOUR = 30; // Day ends at 6 AM next day (24 + 6 = 30)
const TOTAL_HOURS = END_HOUR - START_HOUR; // 24 hours total
const TOTAL_SLOTS = TOTAL_HOURS * SLOTS_PER_HOUR; // 48 slots
const PIXELS_PER_HOUR = 90; // Height of one hour in pixels
const PIXELS_PER_SLOT = PIXELS_PER_HOUR / SLOTS_PER_HOUR; // 45 pixels per 30-minute slot
const HOURS_IN_DAY = 24;
const MINUTES_IN_HOUR = 60;
const MINUTES_IN_DAY = HOURS_IN_DAY * MINUTES_IN_HOUR;
const START_HOUR_MINUTES = START_HOUR * MINUTES_IN_HOUR;
const END_HOUR_MINUTES = END_HOUR * MINUTES_IN_HOUR;

// UI Configuration
const UPDATE_INTERVAL_MS = 60000; // Update current time line every minute
const MODAL_FOCUS_DELAY_MS = 100; // Delay before focusing input in modal
const NEXT_DAY_HOUR_THRESHOLD = 24; // Hour at which next-day styling starts
const NEXT_DAY_CLASS = 'next-day';
const DRAGGING_EVENT_CLASS = 'dragging-event';
const RESIZING_EVENT_CLASS = 'resizing-event';
const EVENT_MIN_HEIGHT_FOR_TIME = 30; // Minimum height in pixels to show time in event
const DATE_PADDING_DIGITS = 2; // Number of digits for date padding (e.g., '01', '02')
const OVERLAP_OFFSET_PX = 10; // Left offset in pixels for overlapping events
const EVENT_BASE_LEFT_PX = 4; // Base left position for events in pixels

// CSS Class Names
const EVENT_BLOCK_CLASS = 'event-block';
const EVENT_TITLE_CLASS = 'event-title';
const EVENT_TIME_CLASS = 'event-time';
const EVENT_GRID_CLASS = 'event-grid';
const RESIZE_HANDLE_CLASS = 'resize-handle';
const CURRENT_TIME_LINE_CLASS = 'current-time-line';
const CURRENT_TIME_CIRCLE_CLASS = 'current-time-circle';
const TIME_SLOT_CLASS = 'time-slot';
const TIME_LABEL_CLASS = 'time-label';
const GRID_SLOT_CLASS = 'grid-slot';
const MODAL_ACTIVE_CLASS = 'active';
const DRAG_PREVIEW_CLASS = 'drag-preview';

// DOM Element IDs
const EVENT_MODAL_ID = 'eventModal';
const EVENT_FORM_ID = 'eventForm';
const EVENT_TITLE_INPUT_ID = 'eventTitle';
const START_TIME_INPUT_ID = 'startTime';
const END_TIME_INPUT_ID = 'endTime';
const DELETE_BTN_ID = 'deleteBtn';
const MODAL_HEADER_ID = 'modalHeader';
const DAY_NUMBER_ID = 'dayNumber';
const DAY_NAME_ID = 'dayName';
const FULL_DATE_ID = 'fullDate';
const TIME_COLUMN_ID = 'timeColumn';
const EVENTS_COLUMN_ID = 'eventsColumn';

// Locale Configuration
const LOCALE = 'en-US';
const WEEKDAY_FORMAT = 'short';
const MONTH_FORMAT = 'long';

// Time Display Configuration
const AM_SUFFIX = 'AM';
const PM_SUFFIX = 'PM';
const NOON_HOUR = 12;
const MIDNIGHT_HOUR = 0;
const PM_HOUR_OFFSET = 12;

// LocalStorage Configuration
const STORAGE_KEY_PREFIX = 'timeblock-events-';

// UI Text
const MODAL_CREATE_HEADER = 'Create Event';
const MODAL_EDIT_HEADER = 'Edit Event';
const INVALID_TIME_ALERT = 'End time must be after start time!';

// Utility functions for slot-based time system
function pixelsToSlot(pixels) {
    // Each slot is 30 minutes = 45 pixels (since 1 hour = 90px and we have 2 slots per hour)
    return Math.floor(pixels / PIXELS_PER_SLOT);
}

// Check if two events overlap
function eventsOverlap(event1, event2) {
    const start1 = timeToSlot(event1.startTime);
    const end1 = timeToSlot(event1.endTime);
    const start2 = timeToSlot(event2.startTime);
    const end2 = timeToSlot(event2.endTime);

    return start1 < end2 && start2 < end1;
}

function slotToPixels(slot) {
    return slot * PIXELS_PER_SLOT;
}

function slotToTime(slot) {
    const totalMinutes = (slot * SLOT_DURATION) + START_HOUR_MINUTES;
    const hours = Math.floor(totalMinutes / MINUTES_IN_HOUR) % HOURS_IN_DAY;
    const minutes = totalMinutes % MINUTES_IN_HOUR;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

function timeToSlot(timeString) {
    const [hours, minutes] = timeString.split(':').map(Number);
    let totalMinutes = hours * MINUTES_IN_HOUR + minutes;

    // Adjust for hours before START_HOUR (they belong to next day)
    if (hours < START_HOUR) {
        totalMinutes += MINUTES_IN_DAY;
    }

    return Math.floor((totalMinutes - START_HOUR_MINUTES) / SLOT_DURATION);
}

// Get date key for localStorage (YYYY-MM-DD format)
function getDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(DATE_PADDING_DIGITS, '0');
    const day = String(date.getDate()).padStart(DATE_PADDING_DIGITS, '0');
    return `${year}-${month}-${day}`;
}

// Save events to localStorage for current date
function saveEvents() {
    if (!currentDate) return;
    const key = STORAGE_KEY_PREFIX + getDateKey(currentDate);
    localStorage.setItem(key, JSON.stringify(timeBlocks));
}

// Load events from localStorage for current date
function loadEvents() {
    if (!currentDate) return;
    const key = STORAGE_KEY_PREFIX + getDateKey(currentDate);
    const saved = localStorage.getItem(key);
    if (saved) {
        try {
            timeBlocks = JSON.parse(saved);
            renderEvents();
        } catch (e) {
            console.error('Error loading events:', e);
            timeBlocks = [];
        }
    } else {
        timeBlocks = [];
    }
}

// Initialize date display
function initDateDisplay() {
    const today = new Date();
    currentDate = today;
    document.getElementById(DAY_NUMBER_ID).textContent = today.getDate();
    document.getElementById(DAY_NAME_ID).textContent = today.toLocaleDateString(LOCALE, { weekday: WEEKDAY_FORMAT }).toUpperCase();
    document.getElementById(FULL_DATE_ID).textContent = today.toLocaleDateString(LOCALE, { month: MONTH_FORMAT, year: 'numeric' });
}

// Helper function to format hour for display (12-hour format)
function formatHourDisplay(hour) {
    const hour24 = hour % HOURS_IN_DAY;
    if (hour24 === MIDNIGHT_HOUR) return `${NOON_HOUR} ${AM_SUFFIX}`;
    if (hour24 < NOON_HOUR) return `${hour24} ${AM_SUFFIX}`;
    if (hour24 === NOON_HOUR) return `${NOON_HOUR} ${PM_SUFFIX}`;
    return `${hour24 - PM_HOUR_OFFSET} ${PM_SUFFIX}`;
}

// Create time column
function createTimeColumn() {
    const timeColumn = document.getElementById(TIME_COLUMN_ID);
    let html = '';
    for (let hour = START_HOUR; hour < END_HOUR; hour++) {
        const displayHour = formatHourDisplay(hour);
        const isNextDay = hour >= NEXT_DAY_HOUR_THRESHOLD;

        html += `
            <div class="${TIME_SLOT_CLASS} ${isNextDay ? NEXT_DAY_CLASS : ''}">
                <div class="${TIME_LABEL_CLASS}">${displayHour}</div>
            </div>
        `;
    }
    timeColumn.innerHTML = html;
}

// Create event grid
function createEventGrid() {
    const eventsColumn = document.getElementById(EVENTS_COLUMN_ID);
    const eventGrid = document.createElement('div');
    eventGrid.className = EVENT_GRID_CLASS;

    for (let hour = START_HOUR; hour < END_HOUR; hour++) {
        const slot = document.createElement('div');
        const isNextDay = hour >= NEXT_DAY_HOUR_THRESHOLD;
        slot.className = `${GRID_SLOT_CLASS} ${isNextDay ? NEXT_DAY_CLASS : ''}`;
        slot.dataset.hour = hour;

        // Add drag event listeners
        slot.addEventListener('mousedown', handleDragStart);

        eventGrid.appendChild(slot);
    }

    eventsColumn.appendChild(eventGrid);
    updateCurrentTimeLine();
    setInterval(updateCurrentTimeLine, UPDATE_INTERVAL_MS);
}

// Handle drag start
function handleDragStart(e) {
    // Check if clicking on an event block
    const eventBlock = e.target.closest(`.${EVENT_BLOCK_CLASS}`);
    if (eventBlock) {
        return; // Event dragging is handled separately
    }

    isDragging = true;

    // Calculate start slot based on click position
    const eventGrid = document.querySelector(`.${EVENT_GRID_CLASS}`);
    const gridRect = eventGrid.getBoundingClientRect();
    const relativeY = e.clientY - gridRect.top;

    dragStartSlot = Math.max(0, Math.min(TOTAL_SLOTS - 1, pixelsToSlot(relativeY)));
    dragCurrentSlot = dragStartSlot;

    // Get the color that will be used for this new event (based on current number of events)
    previewColor = eventColors[timeBlocks.length % eventColors.length];

    // Create drag preview
    dragPreview = document.createElement('div');
    dragPreview.className = DRAG_PREVIEW_CLASS;
    dragPreview.style.setProperty('--event-color', previewColor);
    document.querySelector(`.${EVENT_GRID_CLASS}`).appendChild(dragPreview);

    updateDragPreview();
}

// Handle drag move
function handleDragMove(e) {
    if (!isDragging) return;

    // Calculate current slot based on mouse position
    const eventGrid = document.querySelector(`.${EVENT_GRID_CLASS}`);
    const gridRect = eventGrid.getBoundingClientRect();
    const relativeY = e.clientY - gridRect.top;

    const newSlot = Math.max(0, Math.min(TOTAL_SLOTS - 1, pixelsToSlot(relativeY)));

    // Always update if the slot changed
    if (newSlot !== dragCurrentSlot) {
        dragCurrentSlot = newSlot;
    }

    // Always update preview on mouse move
    updateDragPreview();
}

// Handle drag end
function handleDragEnd(e) {
    if (!isDragging) return;

    isDragging = false;

    // Remove drag preview
    if (dragPreview) {
        dragPreview.remove();
        dragPreview = null;
    }

    // Open modal with the selected time range
    if (dragStartSlot !== null && dragCurrentSlot !== null) {
        const startSlot = Math.min(dragStartSlot, dragCurrentSlot);
        const endSlot = Math.max(dragStartSlot, dragCurrentSlot) + 1; // +1 to make it inclusive

        openModalWithTimeRange(startSlot, endSlot);
    }

    dragStartSlot = null;
    dragCurrentSlot = null;
    previewColor = null;
}

// Update drag preview position and size
function updateDragPreview() {
    if (!dragPreview) return;

    const startSlot = Math.min(dragStartSlot, dragCurrentSlot);
    const endSlot = Math.max(dragStartSlot, dragCurrentSlot) + 1; // +1 to make it inclusive

    const topPosition = slotToPixels(startSlot);
    const height = slotToPixels(endSlot - startSlot);

    dragPreview.style.top = `${topPosition}px`;
    dragPreview.style.height = `${height}px`;
}

// Open modal with time range (using slots)
function openModalWithTimeRange(startSlot, endSlot) {
    const startTime = slotToTime(startSlot);
    const endTime = slotToTime(endSlot);

    const modal = document.getElementById(EVENT_MODAL_ID);
    const form = document.getElementById(EVENT_FORM_ID);
    const deleteBtn = document.getElementById(DELETE_BTN_ID);

    editingEventId = null;
    document.getElementById(MODAL_HEADER_ID).textContent = MODAL_CREATE_HEADER;
    form.reset();
    document.getElementById(START_TIME_INPUT_ID).value = startTime;
    document.getElementById(END_TIME_INPUT_ID).value = endTime;
    deleteBtn.style.display = 'none';

    modal.classList.add(MODAL_ACTIVE_CLASS);

    // Focus on title input
    setTimeout(() => {
        document.getElementById(EVENT_TITLE_INPUT_ID).focus();
    }, MODAL_FOCUS_DELAY_MS);
}

// Update current time line
function updateCurrentTimeLine() {
    const now = new Date();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    let totalMinutes = hours * MINUTES_IN_HOUR + minutes;

    // Adjust for hours before START_HOUR (they belong to next day)
    if (hours < START_HOUR) {
        totalMinutes += MINUTES_IN_DAY;
    }

    let line = document.querySelector(`.${CURRENT_TIME_LINE_CLASS}`);

    if (totalMinutes >= START_HOUR_MINUTES && totalMinutes < END_HOUR_MINUTES) {
        const offsetMinutes = totalMinutes - START_HOUR_MINUTES;
        const topPosition = (offsetMinutes / MINUTES_IN_HOUR) * PIXELS_PER_HOUR;

        if (!line) {
            line = document.createElement('div');
            line.className = CURRENT_TIME_LINE_CLASS;
            line.innerHTML = `<div class="${CURRENT_TIME_CIRCLE_CLASS}"></div>`;
            document.querySelector(`.${EVENT_GRID_CLASS}`).appendChild(line);
        }
        line.style.top = `${topPosition}px`;
        line.style.display = 'block';
    } else {
        // Hide line if current time is outside our range
        if (line) {
            line.style.display = 'none';
        }
    }
}

// Open modal (for editing events)
function openModal(hour = null, event = null) {
    const modal = document.getElementById(EVENT_MODAL_ID);
    const form = document.getElementById(EVENT_FORM_ID);
    const deleteBtn = document.getElementById(DELETE_BTN_ID);

    if (event) {
        // Edit mode
        editingEventId = event.id;
        document.getElementById(MODAL_HEADER_ID).textContent = MODAL_EDIT_HEADER;
        document.getElementById(EVENT_TITLE_INPUT_ID).value = event.title;
        document.getElementById(START_TIME_INPUT_ID).value = event.startTime;
        document.getElementById(END_TIME_INPUT_ID).value = event.endTime;
        deleteBtn.style.display = 'block';
        deleteBtn.onclick = () => deleteEvent(event.id);
    } else {
        // Create mode
        editingEventId = null;
        document.getElementById(MODAL_HEADER_ID).textContent = MODAL_CREATE_HEADER;
        form.reset();
        if (hour !== null) {
            const startTime = `${hour.toString().padStart(DATE_PADDING_DIGITS, '0')}:00`;
            const endHour = hour + 1;
            const endTime = `${endHour.toString().padStart(DATE_PADDING_DIGITS, '0')}:00`;
            document.getElementById(START_TIME_INPUT_ID).value = startTime;
            document.getElementById(END_TIME_INPUT_ID).value = endTime;
        }
        deleteBtn.style.display = 'none';
    }

    modal.classList.add(MODAL_ACTIVE_CLASS);
}

// Close modal
function closeModal() {
    document.getElementById(EVENT_MODAL_ID).classList.remove(MODAL_ACTIVE_CLASS);
    document.getElementById(EVENT_FORM_ID).reset();
    editingEventId = null;
}

// Form submission
document.addEventListener('DOMContentLoaded', function() {
    document.getElementById(EVENT_FORM_ID).addEventListener('submit', function(e) {
        e.preventDefault();

        const title = document.getElementById(EVENT_TITLE_INPUT_ID).value;
        const startTime = document.getElementById(START_TIME_INPUT_ID).value;
        const endTime = document.getElementById(END_TIME_INPUT_ID).value;

        // Convert times to slots for proper comparison (handles midnight wrap-around)
        const startSlot = timeToSlot(startTime);
        const endSlot = timeToSlot(endTime);

        if (startSlot >= endSlot) {
            alert(INVALID_TIME_ALERT);
            return;
        }

        if (editingEventId !== null) {
            // Update existing event
            const event = timeBlocks.find(b => b.id === editingEventId);
            if (event) {
                event.title = title;
                event.startTime = startTime;
                event.endTime = endTime;
            }
        } else {
            // Create new event - use current timeBlocks length as index for color
            const color = eventColors[timeBlocks.length % eventColors.length];

            const block = {
                id: Date.now(),
                title: title,
                startTime: startTime,
                endTime: endTime,
                color: color  // Just store the single color value
            };
            timeBlocks.push(block);
        }

        closeModal();
        renderEvents();
        saveEvents();
    });

    // Close modal on outside click
    document.getElementById(EVENT_MODAL_ID).addEventListener('click', function(e) {
        if (e.target === this) {
            closeModal();
        }
    });

    // Close modal on ESC key press
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' || e.key === 'Esc') {
            const modal = document.getElementById(EVENT_MODAL_ID);
            if (modal.classList.contains(MODAL_ACTIVE_CLASS)) {
                closeModal();
            }
        }
    });

    // Add global mouse event listeners for dragging, moving, and resizing
    document.addEventListener('mousemove', (e) => {
        handleDragMove(e);
        handleEventDragMove(e);
        handleResizeMove(e);
    });
    document.addEventListener('mouseup', (e) => {
        handleDragEnd(e);
        handleEventDragEnd(e);
        handleResizeEnd(e);
    });

    // Initialize
    initDateDisplay();
    createTimeColumn();
    createEventGrid();

    // Load events after DOM is ready
    loadEvents();
});

// Delete event
function deleteEvent(id) {
    timeBlocks = timeBlocks.filter(block => block.id !== id);
    closeModal();
    renderEvents();
    saveEvents();
}

// Event drag handlers
function handleEventDragStart(e, block, eventBlock) {
    e.stopPropagation();

    isDraggingEvent = true;
    draggingEvent = block;
    eventDragMoved = false; // Reset moved flag

    // Calculate offset from top of event to mouse position
    const rect = eventBlock.getBoundingClientRect();
    const gridRect = document.querySelector(`.${EVENT_GRID_CLASS}`).getBoundingClientRect();
    dragOffsetY = e.clientY - rect.top;

    // Don't prevent default or change cursor yet - wait to see if they actually drag
    e.preventDefault();
}

function handleEventDragMove(e) {
    if (!isDraggingEvent || !draggingEvent) return;

    const eventGrid = document.querySelector(`.${EVENT_GRID_CLASS}`);
    const gridRect = eventGrid.getBoundingClientRect();

    // Calculate new position in pixels
    const relativeY = e.clientY - gridRect.top - dragOffsetY;

    // Convert to slots
    const newStartSlot = Math.max(0, Math.min(TOTAL_SLOTS - 1, pixelsToSlot(relativeY)));

    // Get event duration in slots
    const startSlot = timeToSlot(draggingEvent.startTime);
    const endSlot = timeToSlot(draggingEvent.endTime);
    const durationSlots = endSlot - startSlot;

    // Ensure event doesn't go past end of day
    const finalStartSlot = Math.min(newStartSlot, TOTAL_SLOTS - durationSlots);
    const finalEndSlot = finalStartSlot + durationSlots;

    // Only update if position changed
    const newStartTime = slotToTime(finalStartSlot);
    const newEndTime = slotToTime(finalEndSlot);

    if (draggingEvent.startTime !== newStartTime || draggingEvent.endTime !== newEndTime) {
        if (!eventDragMoved) {
            // First move - update cursor and render
            eventDragMoved = true;
            document.body.style.cursor = 'grabbing';
        }
        draggingEvent.startTime = newStartTime;
        draggingEvent.endTime = newEndTime;
        renderEvents();
    }
}

function handleEventDragEnd(e) {
    if (!isDraggingEvent) return;

    const didMove = eventDragMoved;

    isDraggingEvent = false;
    draggingEvent = null;
    dragOffsetY = 0;
    eventDragMoved = false;

    document.body.style.cursor = '';

    // Only re-render if we actually moved
    if (didMove) {
        // Remove dragging class
        document.querySelectorAll(`.${EVENT_BLOCK_CLASS}`).forEach(el => {
            el.classList.remove(DRAGGING_EVENT_CLASS);
        });

        // Re-render to ensure clean state
        renderEvents();
        saveEvents();
    }
}


// Resize handlers
function handleResizeStart(e, block, eventBlock) {
    e.stopPropagation();
    e.preventDefault();

    isResizing = true;
    resizingEvent = block;

    document.body.style.cursor = 'ns-resize';

    // Trigger immediate re-render to apply resizing class
    renderEvents();
}

function handleResizeMove(e) {
    if (!isResizing || !resizingEvent) return;

    const eventGrid = document.querySelector(`.${EVENT_GRID_CLASS}`);
    const gridRect = eventGrid.getBoundingClientRect();

    // Calculate new end position in pixels
    const relativeY = e.clientY - gridRect.top;

    // Convert to slots - add 1 because we want the slot the mouse is IN, not just passed
    const mouseSlot = Math.max(0, Math.min(TOTAL_SLOTS - 1, pixelsToSlot(relativeY)));
    const newEndSlot = mouseSlot + 1; // End slot is exclusive (one past the mouse position)

    // Get start slot
    const startSlot = timeToSlot(resizingEvent.startTime);

    // Ensure minimum duration of 1 slot (30 minutes)
    const finalEndSlot = Math.max(startSlot + 1, Math.min(TOTAL_SLOTS, newEndSlot));

    // Only update if end time changed
    const newEndTime = slotToTime(finalEndSlot);

    if (resizingEvent.endTime !== newEndTime) {
        resizingEvent.endTime = newEndTime;
        renderEvents();
    }
}

function handleResizeEnd(e) {
    if (!isResizing) return;

    isResizing = false;
    resizingEvent = null;

    document.body.style.cursor = '';

    // Remove resizing class
    document.querySelectorAll(`.${EVENT_BLOCK_CLASS}`).forEach(el => {
        el.classList.remove(RESIZING_EVENT_CLASS);
    });

    // Re-render to ensure clean state
    renderEvents();
    saveEvents();
}

// Render events
function renderEvents() {
    // Remove existing event blocks
    document.querySelectorAll(`.${EVENT_BLOCK_CLASS}`).forEach(el => el.remove());

    const eventGrid = document.querySelector(`.${EVENT_GRID_CLASS}`);

    // Sort blocks by start time to determine overlap order
    const sortedBlocks = [...timeBlocks].sort((a, b) => {
        return timeToSlot(a.startTime) - timeToSlot(b.startTime);
    });

    sortedBlocks.forEach((block, index) => {
        // Check if this event overlaps with any earlier events
        let overlapCount = 0;
        for (let i = 0; i < index; i++) {
            if (eventsOverlap(sortedBlocks[i], block)) {
                overlapCount++;
            }
        }

        const leftOffset = overlapCount * OVERLAP_OFFSET_PX;
        const [startHour, startMin] = block.startTime.split(':').map(Number);
        const [endHour, endMin] = block.endTime.split(':').map(Number);

        let startMinutes = startHour * MINUTES_IN_HOUR + startMin;
        let endMinutes = endHour * MINUTES_IN_HOUR + endMin;

        // Adjust for hours before START_HOUR (they belong to next day)
        if (startHour < START_HOUR) {
            startMinutes += MINUTES_IN_DAY;
        }
        if (endHour < START_HOUR) {
            endMinutes += MINUTES_IN_DAY;
        }

        // Calculate position relative to START_HOUR
        const offsetStartMinutes = startMinutes - START_HOUR_MINUTES;
        const durationMinutes = endMinutes - startMinutes;

        // Convert minutes to pixels
        const topPosition = (offsetStartMinutes / MINUTES_IN_HOUR) * PIXELS_PER_HOUR;
        const height = (durationMinutes / MINUTES_IN_HOUR) * PIXELS_PER_HOUR;

        const eventBlock = document.createElement('div');
        eventBlock.className = EVENT_BLOCK_CLASS;
        eventBlock.style.top = `${topPosition}px`;
        eventBlock.style.height = `${height}px`;
        eventBlock.style.left = `${EVENT_BASE_LEFT_PX + leftOffset}px`; // Base left + offset for overlaps

        // Apply event color
        if (block.color) {
            eventBlock.style.setProperty('--event-color', block.color);
        }

        // Add dragging or resizing class if this is the active event
        if (isDraggingEvent && draggingEvent === block) {
            eventBlock.classList.add(DRAGGING_EVENT_CLASS);
        }
        if (isResizing && resizingEvent === block) {
            eventBlock.classList.add(RESIZING_EVENT_CLASS);
        }

        // Add resize handle at the bottom
        const resizeHandle = document.createElement('div');
        resizeHandle.className = RESIZE_HANDLE_CLASS;
        resizeHandle.addEventListener('mousedown', (e) => {
            handleResizeStart(e, block, eventBlock);
        });

        // Add mouse event listeners for dragging
        eventBlock.addEventListener('mousedown', (e) => {
            // Don't start drag if clicking resize handle
            if (e.target.classList.contains(RESIZE_HANDLE_CLASS)) return;
            if (e.target.tagName === 'BUTTON') return;
            handleEventDragStart(e, block, eventBlock);
        });

        // Click to edit (only if we didn't drag/resize)
        eventBlock.addEventListener('click', (e) => {
            e.stopPropagation();
            openModal(null, block);
        });

        const title = document.createElement('div');
        title.className = EVENT_TITLE_CLASS;
        title.textContent = block.title;

        const time = document.createElement('div');
        time.className = EVENT_TIME_CLASS;
        time.textContent = `${formatTime(block.startTime)} - ${formatTime(block.endTime)}`;

        eventBlock.appendChild(title);
        if (height > EVENT_MIN_HEIGHT_FOR_TIME) {
            eventBlock.appendChild(time);
        }
        eventBlock.appendChild(resizeHandle);

        eventGrid.appendChild(eventBlock);
    });
}

// Format time
function formatTime(time) {
    const [hours, minutes] = time.split(':').map(Number);
    const ampm = hours >= NOON_HOUR ? PM_SUFFIX : AM_SUFFIX;
    const displayHour = hours % NOON_HOUR || NOON_HOUR;
    return `${displayHour}:${minutes.toString().padStart(DATE_PADDING_DIGITS, '0')} ${ampm}`;
}
