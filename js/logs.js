(function(window) {
    'use strict';

    var STORAGE_KEY_LOGS = 'expense_tracker_logs';

    var AppLogs = {
        getLogs: function() {
            try {
                var data = localStorage.getItem(STORAGE_KEY_LOGS);
                if (data) {
                    return JSON.parse(data);
                } else {
                    return [];
                }
            } catch (e) {
                console.error("Failed to read logs from localStorage", e);
                return [];
            }
        },

        saveLogs: function(logs) {
            try {
                localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(logs));
                return true;
            } catch (e) {
                console.error("Failed to save logs to localStorage", e);
                return false;
            }
        },

        addLog: function(activityType, description, expenseId) {
            var logs = this.getLogs();
            
            var uniqueId = 'log_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
            var processName = '';
            
            if (activityType === 'add') {
                processName = 'addExpense';
            } else if (activityType === 'edit') {
                processName = 'updateExpense';
            } else if (activityType === 'delete') {
                processName = 'deleteExpense';
            } else {
                processName = 'unknownProcess';
            }

            var newLog = {
                id: uniqueId,
                timestamp: new Date().toISOString(),
                activityType: activityType, // 'add', 'edit', 'delete'
                process: processName,
                description: description,
                expenseId: expenseId || null
            };
            
            logs.unshift(newLog);
            this.saveLogs(logs);
            return newLog;
        },

        clearLogs: function() {
            try {
                localStorage.removeItem(STORAGE_KEY_LOGS);
                return true;
            } catch (e) {
                return false;
            }
        },

        getFilteredLogs: function(filters) {
            var logs = this.getLogs();
            var filteredLogs = [];
            var filterType = filters && filters.activityType ? filters.activityType : 'all';

            // Filter by activity type using standard loop
            for (var i = 0; i < logs.length; i++) {
                var log = logs[i];
                var matchesType = (filterType === 'all' || log.activityType === filterType);
                if (matchesType) {
                    filteredLogs.push(log);
                }
            }

            // Sort by Date using a comparison function
            var sortOrder = filters && filters.sortOrder ? filters.sortOrder : 'desc';
            filteredLogs.sort(function(a, b) {
                var dateA = new Date(a.timestamp);
                var dateB = new Date(b.timestamp);
                if (sortOrder === 'asc') {
                    return dateA - dateB;
                } else {
                    return dateB - dateA;
                }
            });

            return filteredLogs;
        }
    };

    window.AppLogs = AppLogs;

})(window);
