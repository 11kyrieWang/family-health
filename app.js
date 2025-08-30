// 家庭健康档案管理系统 - 增强版

// 云端数据同步管理器
class CloudSyncManager {
    constructor() {
        this.familyId = this.getFamilyId();
        this.lastSyncTime = localStorage.getItem('lastSyncTime') || 0;
        this.syncStorageKey = 'family_health_sync_data';
    }

    // 获取或生成家庭ID
    getFamilyId() {
        let familyId = localStorage.getItem('familyId');
        if (!familyId) {
            familyId = 'family_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem('familyId', familyId);
        }
        return familyId;
    }

    // 上传数据到云端（使用localStorage作为临时云存储）
    async uploadData(data) {
        try {
            const payload = {
                familyId: this.familyId,
                data: data,
                timestamp: Date.now(),
                deviceId: this.getDeviceId(),
                version: Date.now()
            };

            // 使用localStorage作为云存储的替代方案
            // 在实际应用中，这里应该使用真正的云存储服务
            const syncData = {
                [this.familyId]: payload
            };
            
            // 保存到本地存储（模拟云存储）
            localStorage.setItem(this.syncStorageKey, JSON.stringify(syncData));
            localStorage.setItem('lastSyncTime', Date.now());
            
            console.log('数据已上传到云端:', payload);
            return { success: true, id: this.familyId };
        } catch (error) {
            console.error('Upload failed:', error);
            return { success: false, error: error.message };
        }
    }

    // 从云端下载数据
    async downloadData() {
        try {
            const syncDataStr = localStorage.getItem(this.syncStorageKey);
            if (!syncDataStr) {
                return { success: false, error: '没有找到云端数据' };
            }

            const syncData = JSON.parse(syncDataStr);
            const familyData = syncData[this.familyId];
            
            if (!familyData) {
                return { success: false, error: '没有找到当前家庭的数据' };
            }

            localStorage.setItem('lastSyncTime', Date.now());
            console.log('从云端下载数据:', familyData);
            return { success: true, data: familyData };
        } catch (error) {
            console.error('Download failed:', error);
            return { success: false, error: error.message };
        }
    }

    // 合并本地和云端数据
    mergeData(localData, cloudData) {
        const merged = JSON.parse(JSON.stringify(localData)); // 深拷贝
        
        for (const member in cloudData.data) {
            if (!merged[member]) {
                merged[member] = cloudData.data[member];
            } else {
                // 合并每个成员的数据
                ['bloodPressure', 'medication', 'symptoms'].forEach(category => {
                    if (cloudData.data[member][category]) {
                        const localRecords = merged[member][category] || [];
                        const cloudRecords = cloudData.data[member][category] || [];
                        
                        // 合并记录并去重（基于timestamp和deviceId）
                        const allRecords = [...localRecords, ...cloudRecords];
                        const uniqueRecords = allRecords.filter((record, index, self) => 
                            index === self.findIndex(r => 
                                r.timestamp === record.timestamp && 
                                r.deviceId === record.deviceId
                            )
                        );
                        
                        merged[member][category] = uniqueRecords.sort((a, b) => new Date(b.time) - new Date(a.time));
                    }
                });
            }
        }
        
        console.log('数据合并完成:', merged);
        return merged;
    }

    // 获取设备ID
    getDeviceId() {
        let deviceId = localStorage.getItem('deviceId');
        if (!deviceId) {
            deviceId = 'device_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem('deviceId', deviceId);
        }
        return deviceId;
    }

    // 生成分享代码
    generateShareCode() {
        const cloudDataId = localStorage.getItem('cloudDataId');
        if (cloudDataId) {
            return cloudDataId; // 直接返回Gist ID作为分享代码
        }
        return this.familyId; // 返回家庭ID作为分享代码
    }

    // 通过分享代码加入家庭
    async joinFamily(shareCode) {
        try {
            // 分享代码实际上是家庭ID
            const targetFamilyId = shareCode.trim();
            
            // 验证家庭数据是否存在
            const syncDataStr = localStorage.getItem(this.syncStorageKey);
            if (!syncDataStr) {
                return { success: false, error: '没有找到任何家庭数据' };
            }

            const syncData = JSON.parse(syncDataStr);
            if (!syncData[targetFamilyId]) {
                return { success: false, error: '分享代码无效，没有找到对应的家庭数据' };
            }

            // 保存当前数据作为备份
            const currentData = JSON.stringify(localStorage);
            localStorage.setItem(`backup_${Date.now()}`, currentData);

            // 设置新的家庭ID
            localStorage.setItem('familyId', targetFamilyId);
            this.familyId = targetFamilyId;
            
            console.log('成功加入家庭:', targetFamilyId);
            
            return { success: true, familyId: targetFamilyId };
        } catch (error) {
            console.error('Join family failed:', error);
            return { success: false, error: error.message };
        }
    }

    // 获取所有可用的家庭数据（用于调试）
    getAllFamilyData() {
        try {
            const syncDataStr = localStorage.getItem(this.syncStorageKey);
            if (!syncDataStr) return {};
            return JSON.parse(syncDataStr);
        } catch (error) {
            console.error('获取家庭数据失败:', error);
            return {};
        }
    }
}

class HealthRecordSystem {
    constructor() {
        this.currentMember = null;
        this.familyMembers = ['王庆生', '何秀英', '王利华', '王利伟', '王洪艳', '刁锋'];
        this.memberAvatars = {
            '王庆生': 'fas fa-user-tie',
            '何秀英': 'fas fa-female',
            '王利华': 'fas fa-male',
            '王利伟': 'fas fa-user',
            '王洪艳': 'fas fa-female',
            '刁锋': 'fas fa-user-circle'
        };
        
        this.isWechatBrowser = this.isWechat();
        this.cloudSync = new CloudSyncManager();
        this.initializeData();
        this.initializePWA();
        this.bindEvents();
        this.updateMemberStats();
        this.initializeWechatNavigation();
        this.initializeCloudSync();
    }

    // 初始化云同步功能
    async initializeCloudSync() {
        // 检查是否需要自动同步
        const lastSyncTime = localStorage.getItem('lastSyncTime');
        const now = Date.now();
        const sixHours = 6 * 60 * 60 * 1000; // 6小时

        if (!lastSyncTime || (now - parseInt(lastSyncTime)) > sixHours) {
            await this.syncWithCloud();
        }

        // 添加定期同步
        setInterval(() => {
            this.syncWithCloud();
        }, sixHours);
    }

    // 与云端同步数据
    async syncWithCloud() {
        try {
            console.log('开始同步数据...');
            const localData = this.getData();
            
            // 尝试下载云端数据
            const downloadResult = await this.cloudSync.downloadData();
            console.log('下载结果:', downloadResult);
            
            if (downloadResult.success) {
                // 合并数据
                const mergedData = this.cloudSync.mergeData(localData, downloadResult.data);
                this.saveData(mergedData);
                console.log('数据合并完成');
            } else if (downloadResult.error !== '没有找到云端数据') {
                console.warn('下载失败但继续上传:', downloadResult.error);
                this.showToast(`下载警告: ${downloadResult.error}`, 'warning');
            }

            // 上传最新数据到云端
            const uploadResult = await this.cloudSync.uploadData(this.getData());
            console.log('上传结果:', uploadResult);
            
            if (uploadResult.success) {
                this.showToast('数据同步成功', 'success');
                this.updateSyncDisplay();
            } else {
                this.showToast(`同步失败: ${uploadResult.error}`, 'error');
            }
        } catch (error) {
            console.error('Sync failed:', error);
        }
    }

    // 手动同步数据
    async manualSync() {
        this.showToast('正在同步数据...', 'info');
        await this.syncWithCloud();
        this.updateMemberStats();
        this.showToast('同步完成', 'success');
    }

    // 生成分享二维码
    async generateShareQR() {
        const shareCode = this.cloudSync.generateShareCode();
        const familyId = this.cloudSync.familyId;
        
        const shareInfo = `家庭健康档案分享
分享代码：${shareCode}
家庭ID：${familyId}

请其他家庭成员在"数据同步"页面输入分享代码加入家庭。`;

        // 显示分享信息
        const shareModal = document.createElement('div');
        shareModal.innerHTML = `
            <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); z-index: 2000; display: flex; align-items: center; justify-content: center; padding: 20px;">
                <div style="background: white; border-radius: 15px; max-width: 400px; width: 100%; padding: 30px; text-align: center;">
                    <h3 style="margin-top: 0; color: #333;">分享家庭健康档案</h3>
                    <div style="background: #f8f9fa; padding: 20px; border-radius: 10px; margin: 20px 0; white-space: pre-line; font-family: monospace; font-size: 14px;">
${shareInfo}
                    </div>
                    <div style="display: flex; gap: 10px; justify-content: center;">
                        <button onclick="navigator.clipboard.writeText('${shareCode}').then(() => this.parentElement.parentElement.parentElement.parentElement.remove())" 
                                style="background: var(--primary-gradient); color: white; border: none; padding: 12px 20px; border-radius: 8px; cursor: pointer;">
                            复制分享代码
                        </button>
                        <button onclick="this.parentElement.parentElement.parentElement.parentElement.remove()" 
                                style="background: #6c757d; color: white; border: none; padding: 12px 20px; border-radius: 8px; cursor: pointer;">
                            关闭
                        </button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(shareModal);
    }

    // 加入家庭
    async joinFamily(shareCode) {
        if (!shareCode) {
            this.showToast('请输入分享代码', 'error');
            return;
        }

        this.showToast('正在加入家庭...', 'info');
        const result = await this.cloudSync.joinFamily(shareCode);
        
        if (result.success) {
            // 重新初始化数据
            await this.syncWithCloud();
            this.updateMemberStats();
            this.showToast('成功加入家庭！', 'success');
            // 关闭同步界面并刷新主界面
            document.body.removeChild(document.querySelector('[style*="position: fixed"]'));
            this.showMainPage();
        } else {
            this.showToast('加入失败：' + result.error, 'error');
        }
    }

    // 更新同步显示
    updateSyncDisplay() {
        const lastSyncTime = localStorage.getItem('lastSyncTime');
        const syncTimeText = lastSyncTime ? new Date(parseInt(lastSyncTime)).toLocaleString() : '从未同步';
        
        // 更新同步界面中的时间显示
        const syncModal = document.querySelector('[style*="position: fixed"]');
        if (syncModal) {
            const timeElement = syncModal.querySelector('p:last-child');
            if (timeElement && timeElement.textContent.includes('上次同步')) {
                timeElement.innerHTML = `<strong>上次同步：</strong> ${syncTimeText}`;
            }
        }
    }

    // 显示数据同步界面
    showSyncInterface() {
        const lastSyncTime = localStorage.getItem('lastSyncTime');
        const syncTimeText = lastSyncTime ? new Date(parseInt(lastSyncTime)).toLocaleString() : '从未同步';
        const familyId = this.cloudSync.familyId;
        const shareCode = this.cloudSync.generateShareCode();
        const deviceId = this.cloudSync.getDeviceId();

        const syncModal = document.createElement('div');
        syncModal.innerHTML = `
            <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); z-index: 2000; display: flex; align-items: center; justify-content: center; padding: 20px;">
                <div style="background: white; border-radius: 15px; max-width: 500px; width: 100%; max-height: 80vh; overflow-y: auto; padding: 30px;">
                    <h3 style="margin-top: 0; color: #333; text-align: center;">
                        <i class="fas fa-sync-alt" style="margin-right: 10px;"></i>
                        数据同步管理
                    </h3>
                    
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 10px; margin-bottom: 20px;">
                        <h4 style="margin: 0 0 10px 0; color: #495057;">当前状态</h4>
                        <p style="margin: 5px 0;"><strong>家庭ID：</strong> ${familyId}</p>
                        <p style="margin: 5px 0;"><strong>设备ID：</strong> ${deviceId}</p>
                        <p style="margin: 5px 0;"><strong>分享代码：</strong> ${shareCode}</p>
                        <p style="margin: 5px 0;"><strong>上次同步：</strong> ${syncTimeText}</p>
                    </div>

                    <div style="display: grid; gap: 15px;">
                        <button onclick="healthSystem.manualSync()" 
                                style="background: #28a745; color: white; border: none; padding: 15px; border-radius: 8px; cursor: pointer; font-size: 16px;">
                            <i class="fas fa-sync-alt" style="margin-right: 8px;"></i>
                            立即同步数据
                        </button>

                        <button onclick="healthSystem.generateShareQR()" 
                                style="background: var(--primary-gradient); color: white; border: none; padding: 15px; border-radius: 8px; cursor: pointer; font-size: 16px;">
                            <i class="fas fa-qrcode" style="margin-right: 8px;"></i>
                            生成分享代码
                        </button>

                        <button onclick="healthSystem.showDebugInfo()" 
                                style="background: #6c757d; color: white; border: none; padding: 10px 15px; border-radius: 8px; cursor: pointer; font-size: 14px;">
                            <i class="fas fa-bug" style="margin-right: 8px;"></i>
                            查看调试信息
                        </button>

                        <button onclick="healthSystem.showDataMigration()" 
                                style="background: #fd7e14; color: white; border: none; padding: 10px 15px; border-radius: 8px; cursor: pointer; font-size: 14px;">
                            <i class="fas fa-exchange-alt" style="margin-right: 8px;"></i>
                            数据迁移工具
                        </button>

                        <div style="border: 2px dashed #dee2e6; padding: 20px; border-radius: 8px; text-align: center;">
                            <h4 style="margin: 0 0 15px 0; color: #495057;">加入其他家庭</h4>
                            <input type="text" id="joinShareCode" placeholder="请输入分享代码" 
                                   style="width: 100%; padding: 12px; border: 1px solid #ced4da; border-radius: 6px; margin-bottom: 10px; box-sizing: border-box;">
                            <button onclick="healthSystem.joinFamily(document.getElementById('joinShareCode').value)" 
                                    style="background: #17a2b8; color: white; border: none; padding: 12px 20px; border-radius: 6px; cursor: pointer; width: 100%;">
                                <i class="fas fa-users" style="margin-right: 8px;"></i>
                                加入家庭
                            </button>
                        </div>

                        <div style="background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 8px;">
                            <h4 style="margin: 0 0 10px 0; color: #856404;">
                                <i class="fas fa-info-circle" style="margin-right: 8px;"></i>
                                使用说明
                            </h4>
                            <ul style="margin: 0; padding-left: 20px; color: #856404; font-size: 14px;">
                                <li>分享代码给家庭成员，他们可以在不同设备上查看和添加数据</li>
                                <li>数据会自动每6小时同步一次</li>
                                <li>手动同步可以立即更新所有设备的数据</li>
                                <li>加入家庭后，所有成员的数据都会合并显示</li>
                                <li><strong>注意：</strong>当前使用本地存储模拟云同步，实际使用时需要配置真正的云存储服务</li>
                            </ul>
                        </div>
                    </div>

                    <div style="text-align: center; margin-top: 20px;">
                        <button onclick="this.parentElement.parentElement.parentElement.parentElement.remove()" 
                                style="background: #6c757d; color: white; border: none; padding: 12px 24px; border-radius: 8px; cursor: pointer;">
                            关闭
                        </button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(syncModal);
    }

    // 显示调试信息
    showDebugInfo() {
        const debugInfo = {
            familyId: this.cloudSync.familyId,
            deviceId: this.cloudSync.getDeviceId(),
            lastSyncTime: localStorage.getItem('lastSyncTime'),
            shareCode: this.cloudSync.generateShareCode(),
            localDataKeys: Object.keys(localStorage).filter(key => key.startsWith('health_')),
            totalRecords: this.getTotalRecords(),
            allFamilyData: this.cloudSync.getAllFamilyData()
        };

        const debugModal = document.createElement('div');
        debugModal.innerHTML = `
            <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); z-index: 2001; display: flex; align-items: center; justify-content: center; padding: 20px;">
                <div style="background: white; border-radius: 15px; max-width: 600px; width: 100%; max-height: 80vh; overflow-y: auto; padding: 30px;">
                    <h3 style="margin-top: 0; color: #333; text-align: center;">
                        <i class="fas fa-bug" style="margin-right: 10px;"></i>
                        调试信息
                    </h3>
                    
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 10px; margin-bottom: 20px; font-family: monospace; font-size: 12px;">
                        <pre>${JSON.stringify(debugInfo, null, 2)}</pre>
                    </div>

                    <div style="display: grid; gap: 10px;">
                        <button onclick="navigator.clipboard.writeText('${JSON.stringify(debugInfo, null, 2)}'); healthSystem.showToast('调试信息已复制到剪贴板', 'success')" 
                                style="background: #17a2b8; color: white; border: none; padding: 10px; border-radius: 6px; cursor: pointer;">
                            <i class="fas fa-copy" style="margin-right: 8px;"></i>
                            复制调试信息
                        </button>
                        
                        <button onclick="document.body.removeChild(this.closest('[style*=\"position: fixed\"]'))" 
                                style="background: #6c757d; color: white; border: none; padding: 10px; border-radius: 6px; cursor: pointer;">
                            关闭
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(debugModal);
    }

    // 获取总记录数
    getTotalRecords() {
        const data = this.getData();
        let total = 0;
        for (const member in data) {
            if (data[member].bloodPressure) total += data[member].bloodPressure.length;
            if (data[member].medication) total += data[member].medication.length;
            if (data[member].symptoms) total += data[member].symptoms.length;
        }
        return total;
    }

    // 显示数据迁移工具
    showDataMigration() {
        const migrationModal = document.createElement('div');
        migrationModal.innerHTML = `
            <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); z-index: 2002; display: flex; align-items: center; justify-content: center; padding: 20px;">
                <div style="background: white; border-radius: 15px; max-width: 600px; width: 100%; max-height: 80vh; overflow-y: auto; padding: 30px;">
                    <h3 style="margin-top: 0; color: #333; text-align: center;">
                        <i class="fas fa-exchange-alt" style="margin-right: 10px;"></i>
                        数据迁移工具
                    </h3>
                    
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 10px; margin-bottom: 20px;">
                        <h4 style="margin: 0 0 10px 0; color: #495057;">当前数据状态</h4>
                        <p style="margin: 5px 0;"><strong>家庭ID：</strong> ${this.cloudSync.familyId}</p>
                        <p style="margin: 5px 0;"><strong>设备ID：</strong> ${this.cloudSync.getDeviceId()}</p>
                        <p style="margin: 5px 0;"><strong>总记录数：</strong> ${this.getTotalRecords()}</p>
                    </div>

                    <div style="display: grid; gap: 15px;">
                        <div style="border: 1px solid #dee2e6; padding: 20px; border-radius: 8px;">
                            <h4 style="margin: 0 0 15px 0; color: #495057;">导出数据</h4>
                            <p style="margin-bottom: 15px; color: #6c757d; font-size: 14px;">
                                导出当前设备的所有健康数据，可以在其他设备上导入
                            </p>
                            <button onclick="healthSystem.exportAllData()" 
                                    style="background: #28a745; color: white; border: none; padding: 12px 20px; border-radius: 6px; cursor: pointer; width: 100%;">
                                <i class="fas fa-download" style="margin-right: 8px;"></i>
                                导出所有数据
                            </button>
                        </div>

                        <div style="border: 1px solid #dee2e6; padding: 20px; border-radius: 8px;">
                            <h4 style="margin: 0 0 15px 0; color: #495057;">导入数据</h4>
                            <p style="margin-bottom: 15px; color: #6c757d; font-size: 14px;">
                                从其他设备导出的数据文件中导入健康数据
                            </p>
                            <input type="file" id="importFile" accept=".json" style="margin-bottom: 10px; width: 100%;">
                            <button onclick="healthSystem.importAllData()" 
                                    style="background: #17a2b8; color: white; border: none; padding: 12px 20px; border-radius: 6px; cursor: pointer; width: 100%;">
                                <i class="fas fa-upload" style="margin-right: 8px;"></i>
                                导入数据
                            </button>
                        </div>

                        <div style="border: 1px solid #dee2e6; padding: 20px; border-radius: 8px;">
                            <h4 style="margin: 0 0 15px 0; color: #495057;">手动设置家庭ID</h4>
                            <p style="margin-bottom: 15px; color: #6c757d; font-size: 14px;">
                                手动输入其他设备的家庭ID，实现数据同步
                            </p>
                            <input type="text" id="manualFamilyId" placeholder="输入家庭ID" 
                                   style="width: 100%; padding: 12px; border: 1px solid #ced4da; border-radius: 6px; margin-bottom: 10px; box-sizing: border-box;">
                            <button onclick="healthSystem.setFamilyId()" 
                                    style="background: #fd7e14; color: white; border: none; padding: 12px 20px; border-radius: 6px; cursor: pointer; width: 100%;">
                                <i class="fas fa-link" style="margin-right: 8px;"></i>
                                设置家庭ID
                            </button>
                        </div>

                        <div style="background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 8px;">
                            <h4 style="margin: 0 0 10px 0; color: #856404;">
                                <i class="fas fa-info-circle" style="margin-right: 8px;"></i>
                                使用说明
                            </h4>
                            <ul style="margin: 0; padding-left: 20px; color: #856404; font-size: 14px;">
                                <li>导出数据：将当前设备的所有健康数据导出为JSON文件</li>
                                <li>导入数据：从其他设备导出的JSON文件中导入数据</li>
                                <li>设置家庭ID：手动输入其他设备的家庭ID进行同步</li>
                                <li>导入后会自动合并数据，避免重复记录</li>
                            </ul>
                        </div>
                    </div>

                    <div style="text-align: center; margin-top: 20px;">
                        <button onclick="document.body.removeChild(this.closest('[style*=\"position: fixed\"]'))" 
                                style="background: #6c757d; color: white; border: none; padding: 12px 24px; border-radius: 8px; cursor: pointer;">
                            关闭
                        </button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(migrationModal);
    }

    // 导出所有数据
    exportAllData() {
        const exportData = {
            familyId: this.cloudSync.familyId,
            deviceId: this.cloudSync.getDeviceId(),
            exportTime: new Date().toISOString(),
            data: this.getData(),
            syncData: this.cloudSync.getAllFamilyData()
        };

        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `family_health_data_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        this.showToast('数据导出成功！', 'success');
    }

    // 导入所有数据
    importAllData() {
        const fileInput = document.getElementById('importFile');
        const file = fileInput.files[0];
        
        if (!file) {
            this.showToast('请选择要导入的文件', 'error');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const importData = JSON.parse(e.target.result);
                
                if (!importData.data) {
                    this.showToast('文件格式不正确', 'error');
                    return;
                }

                // 合并数据
                const currentData = this.getData();
                const mergedData = this.cloudSync.mergeData(currentData, importData);
                
                // 保存合并后的数据
                this.saveData(mergedData);
                
                // 如果有同步数据，也进行合并
                if (importData.syncData) {
                    const currentSyncData = this.cloudSync.getAllFamilyData();
                    const mergedSyncData = { ...currentSyncData, ...importData.syncData };
                    localStorage.setItem(this.cloudSync.syncStorageKey, JSON.stringify(mergedSyncData));
                }

                this.updateMemberStats();
                this.showToast(`数据导入成功！共导入 ${this.getTotalRecords()} 条记录`, 'success');
                
                // 关闭迁移工具
                document.body.removeChild(document.querySelector('[style*="position: fixed"]'));
            } catch (error) {
                console.error('Import failed:', error);
                this.showToast('数据导入失败：' + error.message, 'error');
            }
        };
        
        reader.readAsText(file);
    }

    // 设置家庭ID
    setFamilyId() {
        const familyIdInput = document.getElementById('manualFamilyId');
        const newFamilyId = familyIdInput.value.trim();
        
        if (!newFamilyId) {
            this.showToast('请输入家庭ID', 'error');
            return;
        }

        // 保存当前数据作为备份
        const currentData = JSON.stringify(localStorage);
        localStorage.setItem(`backup_${Date.now()}`, currentData);

        // 设置新的家庭ID
        localStorage.setItem('familyId', newFamilyId);
        this.cloudSync.familyId = newFamilyId;
        
        this.showToast('家庭ID设置成功！', 'success');
        
        // 关闭迁移工具
        document.body.removeChild(document.querySelector('[style*="position: fixed"]'));
    }

    // 初始化微信导航
    initializeWechatNavigation() {
        if (this.isWechatBrowser) {
            // 在微信中显示特殊的导航提示
            this.showWechatNavigationHint();
            
            // 监听微信的返回事件
            if (typeof WeixinJSBridge !== 'undefined') {
                WeixinJSBridge.call('hideOptionMenu');
                WeixinJSBridge.call('hideToolbar');
            }
        }
    }

    // 显示微信导航提示
    showWechatNavigationHint() {
        const hint = document.createElement('div');
        hint.id = 'wechatHint';
        hint.innerHTML = `
            <div style="position: fixed; top: 0; left: 0; right: 0; background: #ff6b6b; color: white; padding: 8px 15px; text-align: center; font-size: 14px; z-index: 9999; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                <i class="fas fa-info-circle" style="margin-right: 5px;"></i>
                点击左上角返回按钮可回到微信聊天
            </div>
        `;
        document.body.appendChild(hint);
        
        // 3秒后自动隐藏提示
        setTimeout(() => {
            if (hint.parentNode) {
                hint.style.opacity = '0';
                hint.style.transition = 'opacity 0.5s ease';
                setTimeout(() => {
                    if (hint.parentNode) {
                        hint.parentNode.removeChild(hint);
                    }
                }, 500);
            }
        }, 3000);
    }

    // 初始化数据结构
    initializeData() {
        const existingData = localStorage.getItem('familyHealthData');
        if (!existingData) {
            const initialData = {};
            this.familyMembers.forEach(member => {
                initialData[member] = {
                    bloodPressure: [],
                    medication: [],
                    symptoms: []
                };
            });
            localStorage.setItem('familyHealthData', JSON.stringify(initialData));
        }
    }

    // 初始化PWA功能
    initializePWA() {
        // 检查Service Worker支持
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('sw.js')
                    .then(registration => {
                        console.log('SW registered: ', registration);
                    })
                    .catch(registrationError => {
                        console.log('SW registration failed: ', registrationError);
                    });
            });
        }

        // 处理安装提示
        let deferredPrompt;
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredPrompt = e;
            this.showInstallPrompt();
        });

        // 安装按钮事件
        document.addEventListener('click', (e) => {
            if (e.target.id === 'installBtn' && deferredPrompt) {
                deferredPrompt.prompt();
                deferredPrompt.userChoice.then((choiceResult) => {
                    if (choiceResult.outcome === 'accepted') {
                        console.log('用户接受了安装提示');
                    }
                    deferredPrompt = null;
                    this.hideInstallPrompt();
                });
            }
            
            if (e.target.id === 'dismissBtn') {
                this.hideInstallPrompt();
            }
        });
    }

    // 显示安装提示
    showInstallPrompt() {
        const installPrompt = document.getElementById('installPrompt');
        if (installPrompt) {
            installPrompt.style.display = 'block';
            setTimeout(() => {
                installPrompt.classList.add('show');
            }, 100);
        }
    }

    // 隐藏安装提示
    hideInstallPrompt() {
        const installPrompt = document.getElementById('installPrompt');
        if (installPrompt) {
            installPrompt.classList.remove('show');
            setTimeout(() => {
                installPrompt.style.display = 'none';
            }, 300);
        }
    }

    // 绑定事件
    bindEvents() {
        document.addEventListener('DOMContentLoaded', () => {
            this.initializeUI();
        });

        // 点击成员卡片事件
        document.addEventListener('click', (e) => {
            const memberCard = e.target.closest('.member-card');
            if (memberCard) {
                const memberName = memberCard.dataset.member;
                this.enterMemberPage(memberName);
            }

            // 分享按钮事件
            if (e.target.id === 'shareBtn' || e.target.closest('#shareBtn')) {
                this.shareApp();
            }

            // 家庭概览按钮事件
            if (e.target.id === 'familyOverviewBtn' || e.target.closest('#familyOverviewBtn')) {
                this.showFamilyOverview();
            }

            // 数据同步按钮事件
            if (e.target.id === 'syncBtn' || e.target.closest('#syncBtn')) {
                this.showSyncInterface();
            }

            // 选项卡切换
            if (e.target.classList.contains('tab')) {
                this.switchTab(e.target);
            }

            // 返回按钮
            if (e.target.id === 'backBtn' || e.target.closest('#backBtn')) {
                this.backToHome();
            }

            // 导出按钮
            if (e.target.id === 'exportBtn' || e.target.closest('#exportBtn')) {
                this.exportData(this.currentMember);
            }
        });

        // 表单提交事件
        document.addEventListener('submit', (e) => {
            e.preventDefault();
            
            if (e.target.id === 'bloodPressureForm') {
                this.addBloodPressure(this.currentMember);
            } else if (e.target.id === 'medicationForm') {
                this.addMedication(this.currentMember);
            } else if (e.target.id === 'symptomsForm') {
                this.addSymptom(this.currentMember);
            }
        });

        // 监听存储变化（多标签页同步）
        window.addEventListener('storage', (e) => {
            if (e.key === 'familyHealthData') {
                this.updateMemberStats();
                if (this.currentMember) {
                    this.loadMemberData(this.currentMember);
                }
            }
        });
    }

    // 初始化UI
    initializeUI() {
        this.updateMemberStats();
    }

    // 切换选项卡
    switchTab(tabElement) {
        const tabName = tabElement.dataset.tab;
        
        // 移除所有活动状态
        document.querySelectorAll('.tab').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        
        // 添加活动状态
        tabElement.classList.add('active');
        const targetContent = document.getElementById(tabName + 'Tab');
        if (targetContent) {
            targetContent.classList.add('active');
        }
    }

    // 分享应用
    async shareApp() {
        const shareData = {
            title: '家庭健康档案管理系统',
            text: '一个方便记录家庭成员血压、用药、症状等健康数据的应用',
            url: window.location.href
        };

        try {
            if (navigator.share) {
                await navigator.share(shareData);
            } else {
                // 备用分享方案
                this.fallbackShare(shareData);
            }
        } catch (err) {
            console.log('分享失败:', err);
            this.fallbackShare(shareData);
        }
    }

    // 备用分享方案
    fallbackShare(shareData) {
        const url = encodeURIComponent(shareData.url);
        const text = encodeURIComponent(shareData.text);
        
        // 检测微信环境
        if (this.isWechat()) {
            alert('请点击右上角分享按钮，将应用分享给家人');
            return;
        }

        // 复制到剪贴板
        if (navigator.clipboard) {
            navigator.clipboard.writeText(`${shareData.title}\n${shareData.text}\n${shareData.url}`)
                .then(() => {
                    this.showToast('链接已复制到剪贴板，您可以分享给家人了！');
                });
        } else {
            // 显示分享对话框
            this.showShareDialog(shareData);
        }
    }

    // 检测微信环境
    isWechat() {
        return /micromessenger/i.test(navigator.userAgent);
    }

    // 显示分享对话框
    showShareDialog(shareData) {
        const dialog = document.createElement('div');
        dialog.innerHTML = `
            <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); z-index: 2000; display: flex; align-items: center; justify-content: center;">
                <div style="background: white; padding: 30px; border-radius: 15px; max-width: 400px; margin: 20px; text-align: center;">
                    <h3 style="margin-bottom: 15px; color: #2d3748;">分享给家人</h3>
                    <p style="margin-bottom: 20px; color: #666;">复制下面的链接分享给家人使用：</p>
                    <input type="text" value="${shareData.url}" readonly style="width: 100%; padding: 10px; border: 2px solid #e2e8f0; border-radius: 8px; margin-bottom: 15px; font-size: 14px;">
                    <div style="display: flex; gap: 10px; justify-content: center;">
                        <button onclick="this.parentElement.parentElement.parentElement.remove(); navigator.clipboard && navigator.clipboard.writeText('${shareData.url}').then(() => alert('已复制到剪贴板'));" style="background: #667eea; color: white; border: none; padding: 10px 20px; border-radius: 20px; cursor: pointer;">复制链接</button>
                        <button onclick="this.parentElement.parentElement.parentElement.remove();" style="background: #e2e8f0; color: #4a5568; border: none; padding: 10px 20px; border-radius: 20px; cursor: pointer;">关闭</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(dialog);
    }

    // 显示提示信息
    showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <div style="position: fixed; top: 20px; right: 20px; background: ${type === 'success' ? '#38a169' : '#e53e3e'}; color: white; padding: 15px 20px; border-radius: 10px; z-index: 2000; box-shadow: 0 5px 15px rgba(0,0,0,0.2); transform: translateX(100%); transition: transform 0.3s ease;">
                <i class="fas fa-${type === 'success' ? 'check' : 'exclamation'}-circle" style="margin-right: 8px;"></i>
                ${message}
            </div>
        `;
        
        document.body.appendChild(toast);
        
        // 显示动画
        setTimeout(() => {
            toast.firstElementChild.style.transform = 'translateX(0)';
        }, 100);
        
        // 自动隐藏
        setTimeout(() => {
            toast.firstElementChild.style.transform = 'translateX(100%)';
            setTimeout(() => {
                document.body.removeChild(toast);
            }, 300);
        }, 3000);
    }

    // 更新成员统计信息
    updateMemberStats() {
        const data = this.getData();
        this.familyMembers.forEach(member => {
            const statsElement = document.getElementById(`stats-${member}`);
            if (statsElement) {
                const memberData = data[member] || { bloodPressure: [], medication: [], symptoms: [] };
                const totalRecords = memberData.bloodPressure.length + memberData.medication.length + memberData.symptoms.length;
                
                if (totalRecords === 0) {
                    statsElement.textContent = '暂无记录';
                } else {
                    statsElement.innerHTML = `
                        <small>
                            血压: ${memberData.bloodPressure.length} | 
                            用药: ${memberData.medication.length} | 
                            症状: ${memberData.symptoms.length}
                        </small>
                    `;
                }
            }
        });
    }

    // 获取存储的数据
    getData() {
        const data = localStorage.getItem('familyHealthData');
        return data ? JSON.parse(data) : {};
    }

    // 保存数据
    saveData(data) {
        localStorage.setItem('familyHealthData', JSON.stringify(data));
        this.updateMemberStats();
    }

    // 进入成员页面
    enterMemberPage(memberName) {
        this.currentMember = memberName;
        
        // 隐藏主页面，显示成员页面
        const memberPage = document.getElementById('memberPage');
        memberPage.style.display = 'block';
        
        // 更新页面标题
        document.getElementById('memberName').textContent = `${memberName} 的健康档案`;
        
        // 加载数据
        this.loadMemberData(memberName);
        
        // 设置默认时间
        this.setDefaultDateTime();
        
        // 滚动到顶部
        memberPage.scrollTop = 0;
    }

    // 返回主页
    backToHome() {
        const memberPage = document.getElementById('memberPage');
        memberPage.style.display = 'none';
        this.currentMember = null;
        
        // 重置为第一个选项卡
        document.querySelectorAll('.tab').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        
        document.querySelector('.tab[data-tab="bloodPressure"]').classList.add('active');
        document.getElementById('bloodPressureTab').classList.add('active');
    }

    // 加载成员数据
    loadMemberData(memberName) {
        const data = this.getData();
        const memberData = data[memberName] || { bloodPressure: [], medication: [], symptoms: [] };
        
        // 更新血压记录
        this.updateBloodPressureRecords(memberData.bloodPressure, memberName);
        
        // 更新用药记录
        this.updateMedicationRecords(memberData.medication, memberName);
        
        // 更新症状记录
        this.updateSymptomsRecords(memberData.symptoms, memberName);
    }

    // 更新血压记录显示
    updateBloodPressureRecords(records, memberName) {
        const container = document.getElementById('bloodPressureRecords');
        if (!container) return;
        
        if (records.length === 0) {
            container.innerHTML = '<div class="empty-state">暂无血压记录</div>';
            return;
        }
        
        // 按时间倒序排列，最新的在前面
        const sortedRecords = records.sort((a, b) => new Date(b.time) - new Date(a.time));
        
        const tableHTML = `
            <div class="records-table-wrapper">
                <table>
                    <thead>
                        <tr>
                            <th>日期时间</th>
                            <th>收缩压</th>
                            <th>舒张压</th>
                            <th>状态评估</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${sortedRecords.map((record, index) => `
                            <tr>
                                <td>${new Date(record.time).toLocaleString('zh-CN')}</td>
                                <td><strong>${record.systolic}</strong> mmHg</td>
                                <td><strong>${record.diastolic}</strong> mmHg</td>
                                <td><span class="bp-status bp-${this.getBloodPressureLevel(record.systolic, record.diastolic)}">${this.evaluateBloodPressure(record.systolic, record.diastolic)}</span></td>
                                <td>
                                    <button class="delete-btn" onclick="healthSystem.deleteRecord('${memberName}', 'bloodPressure', ${index})">
                                        <i class="fas fa-trash"></i> 删除
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        
        container.innerHTML = tableHTML;
    }

    // 更新用药记录显示
    updateMedicationRecords(records, memberName) {
        const container = document.getElementById('medicationRecords');
        if (!container) return;
        
        if (records.length === 0) {
            container.innerHTML = '<div class="empty-state">暂无用药记录</div>';
            return;
        }
        
        // 按时间倒序排列，最新的在前面
        const sortedRecords = records.sort((a, b) => new Date(b.time) - new Date(a.time));
        
        const tableHTML = `
            <div class="records-table-wrapper">
                <table>
                    <thead>
                        <tr>
                            <th>服用时间</th>
                            <th>药品名称</th>
                            <th>剂量</th>
                            <th>频率</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${sortedRecords.map((record, index) => `
                            <tr>
                                <td>${new Date(record.time).toLocaleString('zh-CN')}</td>
                                <td><strong>${record.name}</strong></td>
                                <td>${record.dosage}</td>
                                <td>${record.frequency}</td>
                                <td>
                                    <button class="delete-btn" onclick="healthSystem.deleteRecord('${memberName}', 'medication', ${index})">
                                        <i class="fas fa-trash"></i> 删除
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        
        container.innerHTML = tableHTML;
    }

    // 更新症状记录显示
    updateSymptomsRecords(records, memberName) {
        const container = document.getElementById('symptomsRecords');
        if (!container) return;
        
        if (records.length === 0) {
            container.innerHTML = '<div class="empty-state">暂无症状记录</div>';
            return;
        }
        
        // 按时间倒序排列，最新的在前面
        const sortedRecords = records.sort((a, b) => new Date(b.time) - new Date(a.time));
        
        const tableHTML = `
            <div class="records-table-wrapper">
                <table>
                    <thead>
                        <tr>
                            <th>时间</th>
                            <th>症状类型</th>
                            <th>严重程度</th>
                            <th>描述</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${sortedRecords.map((record, index) => `
                            <tr>
                                <td>${new Date(record.time).toLocaleString('zh-CN')}</td>
                                <td><strong>${record.type}</strong></td>
                                <td><span class="severity-${record.severity}">${record.severity}</span></td>
                                <td style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${record.description}">${record.description}</td>
                                <td>
                                    <button class="delete-btn" onclick="healthSystem.deleteRecord('${memberName}', 'symptoms', ${index})">
                                        <i class="fas fa-trash"></i> 删除
                                    </button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
        
        container.innerHTML = tableHTML;
    }

    // 设置默认时间
    setDefaultDateTime() {
        const now = new Date();
        const localDateTime = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        
        const timeInputs = ['bloodPressureTime', 'medicationTime', 'symptomTime'];
        timeInputs.forEach(inputId => {
            const input = document.getElementById(inputId);
            if (input) {
                input.value = localDateTime;
            }
        });
    }

    // 获取血压等级
    getBloodPressureLevel(systolic, diastolic) {
        if (systolic < 120 && diastolic < 80) return 'normal';
        if (systolic < 130 && diastolic < 80) return 'elevated';
        if (systolic < 140 || diastolic < 90) return 'stage1';
        if (systolic < 160 || diastolic < 100) return 'stage2';
        return 'stage3';
    }

    // 评估血压状态
    evaluateBloodPressure(systolic, diastolic) {
        if (systolic < 120 && diastolic < 80) return '正常';
        if (systolic < 130 && diastolic < 80) return '正常高值';
        if (systolic < 140 || diastolic < 90) return '高血压1级';
        if (systolic < 160 || diastolic < 100) return '高血压2级';
        return '高血压3级';
    }

    // 添加血压记录
    addBloodPressure(memberName) {
        const systolic = document.getElementById('systolic').value;
        const diastolic = document.getElementById('diastolic').value;
        const time = document.getElementById('bloodPressureTime').value;

        if (!systolic || !diastolic || !time) {
            this.showToast('请填写完整的血压信息', 'error');
            return;
        }

        if (systolic < 50 || systolic > 300 || diastolic < 30 || diastolic > 200) {
            this.showToast('血压数值不在正常范围内，请检查', 'error');
            return;
        }

        const data = this.getData();
        if (!data[memberName]) {
            data[memberName] = { bloodPressure: [], medication: [], symptoms: [] };
        }
        
        data[memberName].bloodPressure.unshift({
            systolic: parseInt(systolic),
            diastolic: parseInt(diastolic),
            time: time,
            timestamp: Date.now(),
            deviceId: this.cloudSync.getDeviceId()
        });

        this.saveData(data);
        this.loadMemberData(memberName);
        
        // 清空表单
        document.getElementById('systolic').value = '';
        document.getElementById('diastolic').value = '';
        this.setDefaultDateTime();
        
        this.showToast('血压记录已保存');
    }

    // 添加用药记录
    addMedication(memberName) {
        const name = document.getElementById('medicationName').value.trim();
        const dosage = document.getElementById('dosage').value.trim();
        const frequency = document.getElementById('frequency').value;
        const time = document.getElementById('medicationTime').value;

        if (!name || !dosage || !frequency || !time) {
            this.showToast('请填写完整的用药信息', 'error');
            return;
        }

        const data = this.getData();
        if (!data[memberName]) {
            data[memberName] = { bloodPressure: [], medication: [], symptoms: [] };
        }
        
        data[memberName].medication.unshift({
            name: name,
            dosage: dosage,
            frequency: frequency,
            time: time,
            timestamp: Date.now(),
            deviceId: this.cloudSync.getDeviceId()
        });

        this.saveData(data);
        this.loadMemberData(memberName);
        
        // 清空表单
        document.getElementById('medicationName').value = '';
        document.getElementById('dosage').value = '';
        document.getElementById('frequency').value = '';
        this.setDefaultDateTime();
        
        this.showToast('用药记录已保存');
    }

    // 添加症状记录
    addSymptom(memberName) {
        const type = document.getElementById('symptomType').value;
        const severity = document.getElementById('severity').value;
        const time = document.getElementById('symptomTime').value;
        const description = document.getElementById('symptomDescription').value.trim();

        if (!type || !severity || !time) {
            this.showToast('请填写完整的症状信息', 'error');
            return;
        }

        const data = this.getData();
        if (!data[memberName]) {
            data[memberName] = { bloodPressure: [], medication: [], symptoms: [] };
        }
        
        data[memberName].symptoms.unshift({
            type: type,
            severity: severity,
            time: time,
            description: description || '无特殊描述',
            timestamp: Date.now(),
            deviceId: this.cloudSync.getDeviceId()
        });

        this.saveData(data);
        this.loadMemberData(memberName);
        
        // 清空表单
        document.getElementById('symptomType').value = '';
        document.getElementById('severity').value = '';
        document.getElementById('symptomDescription').value = '';
        this.setDefaultDateTime();
        
        this.showToast('症状记录已保存');
    }

    // 删除记录
    deleteRecord(memberName, category, index) {
        if (!confirm('确定要删除这条记录吗？')) {
            return;
        }

        const data = this.getData();
        // 获取排序后的记录来找到正确的索引
        const records = data[memberName][category];
        const sortedRecords = records.sort((a, b) => new Date(b.time) - new Date(a.time));
        const recordToDelete = sortedRecords[index];
        
        // 找到原始数组中的索引
        const originalIndex = records.findIndex(record => 
            record.time === recordToDelete.time && 
            record.timestamp === recordToDelete.timestamp
        );
        
        if (originalIndex !== -1) {
            data[memberName][category].splice(originalIndex, 1);
            this.saveData(data);
            this.loadMemberData(memberName);
            this.showToast('记录已删除');
        } else {
            this.showToast('删除失败，请重试', 'error');
        }
    }

    // 导出数据
    exportData(memberName) {
        const data = this.getData();
        const memberData = data[memberName];
        
        if (!memberData || (memberData.bloodPressure.length === 0 && memberData.medication.length === 0 && memberData.symptoms.length === 0)) {
            this.showToast('暂无数据可导出', 'error');
            return;
        }
        
        // 创建CSV内容
        const BOM = '\uFEFF'; // UTF-8 BOM for Excel compatibility
        let csvContent = BOM + `${memberName} 健康档案导出\n`;
        csvContent += `导出时间：${new Date().toLocaleString('zh-CN')}\n\n`;
        
        // 血压数据
        if (memberData.bloodPressure.length > 0) {
            csvContent += '血压记录\n';
            csvContent += '日期时间,收缩压(mmHg),舒张压(mmHg),状态评估\n';
            memberData.bloodPressure.forEach(record => {
                csvContent += `${new Date(record.time).toLocaleString('zh-CN')},${record.systolic},${record.diastolic},${this.evaluateBloodPressure(record.systolic, record.diastolic)}\n`;
            });
            csvContent += '\n';
        }
        
        // 用药数据
        if (memberData.medication.length > 0) {
            csvContent += '用药记录\n';
            csvContent += '服用时间,药品名称,剂量,频率\n';
            memberData.medication.forEach(record => {
                csvContent += `${new Date(record.time).toLocaleString('zh-CN')},${record.name},${record.dosage},${record.frequency}\n`;
            });
            csvContent += '\n';
        }
        
        // 症状数据
        if (memberData.symptoms.length > 0) {
            csvContent += '症状记录\n';
            csvContent += '时间,症状类型,严重程度,描述\n';
            memberData.symptoms.forEach(record => {
                const description = record.description.replace(/"/g, '""'); // 转义CSV中的引号
                csvContent += `${new Date(record.time).toLocaleString('zh-CN')},${record.type},${record.severity},"${description}"\n`;
            });
        }
        
        // 创建下载链接
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `${memberName}_健康档案_${new Date().toISOString().slice(0, 10)}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        this.showToast('数据导出成功！');
    }

    // 获取应用统计信息
    getAppStats() {
        const data = this.getData();
        let totalRecords = 0;
        let totalMembers = 0;
        
        Object.keys(data).forEach(member => {
            totalMembers++;
            const memberData = data[member];
            totalRecords += memberData.bloodPressure.length + memberData.medication.length + memberData.symptoms.length;
        });
        
        return {
            totalMembers,
            totalRecords,
            lastUpdate: localStorage.getItem('lastUpdate') || '从未'
        };
    }

    // 显示家庭数据概览
    showFamilyOverview() {
        const data = this.getData();
        const lastSyncTime = localStorage.getItem('lastSyncTime');
        const syncTimeText = lastSyncTime ? new Date(parseInt(lastSyncTime)).toLocaleString() : '从未同步';
        const familyId = this.cloudSync.familyId;
        const deviceId = this.cloudSync.getDeviceId();
        
        const overviewHTML = `
            <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); z-index: 2000; display: flex; align-items: center; justify-content: center; padding: 20px;">
                <div style="background: white; border-radius: 15px; max-width: 900px; width: 100%; max-height: 80vh; overflow-y: auto; padding: 30px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                        <h2 style="color: #2d3748; margin: 0;">
                            <i class="fas fa-users" style="margin-right: 10px; color: #667eea;"></i>
                            家庭健康数据概览
                        </h2>
                        <button onclick="this.parentElement.parentElement.parentElement.remove();" style="background: #e2e8f0; color: #4a5568; border: none; padding: 8px 16px; border-radius: 8px; cursor: pointer;">关闭</button>
                    </div>
                    
                    <!-- 同步状态信息 -->
                    <div style="background: #f7fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 15px; margin-bottom: 20px;">
                        <h4 style="margin: 0 0 10px 0; color: #2d3748; display: flex; align-items: center;">
                            <i class="fas fa-sync-alt" style="margin-right: 8px; color: #48bb78;"></i>
                            数据同步状态
                        </h4>
                        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; font-size: 14px; color: #4a5568;">
                            <div><strong>家庭ID：</strong> ${familyId.split('_')[1]}</div>
                            <div><strong>设备ID：</strong> ${deviceId.split('_')[2]}</div>
                            <div><strong>上次同步：</strong> ${syncTimeText}</div>
                            <div style="grid-column: 1 / -1;">
                                <button onclick="healthSystem.manualSync(); this.innerHTML='<i class=\\'fas fa-spinner fa-spin\\'></i> 同步中...'; this.disabled=true;" 
                                        style="background: #48bb78; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-size: 14px;">
                                    <i class="fas fa-sync-alt" style="margin-right: 5px;"></i>
                                    立即同步数据
                                </button>
                            </div>
                        </div>
                    </div>
                    
                    <div style="display: grid; gap: 20px;">
                        ${this.familyMembers.map(member => {
                            const memberData = data[member] || { bloodPressure: [], medication: [], symptoms: [] };
                            const totalRecords = memberData.bloodPressure.length + memberData.medication.length + memberData.symptoms.length;
                            
                            return `
                                <div style="border: 1px solid #e2e8f0; border-radius: 10px; padding: 20px;">
                                    <h3 style="color: #2d3748; margin-bottom: 15px; display: flex; align-items: center;">
                                        <i class="${this.memberAvatars[member]}" style="margin-right: 10px; color: #667eea;"></i>
                                        ${member}
                                    </h3>
                                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 15px;">
                                        <div style="text-align: center; padding: 15px; background: #f7fafc; border-radius: 8px;">
                                            <div style="font-size: 1.5rem; font-weight: bold; color: #e53e3e;">${memberData.bloodPressure.length}</div>
                                            <div style="color: #718096; font-size: 0.9rem;">血压记录</div>
                                        </div>
                                        <div style="text-align: center; padding: 15px; background: #f7fafc; border-radius: 8px;">
                                            <div style="font-size: 1.5rem; font-weight: bold; color: #38a169;">${memberData.medication.length}</div>
                                            <div style="color: #718096; font-size: 0.9rem;">用药记录</div>
                                        </div>
                                        <div style="text-align: center; padding: 15px; background: #f7fafc; border-radius: 8px;">
                                            <div style="font-size: 1.5rem; font-weight: bold; color: #d69e2e;">${memberData.symptoms.length}</div>
                                            <div style="color: #718096; font-size: 0.9rem;">症状记录</div>
                                        </div>
                                    </div>
                                    ${totalRecords > 0 ? `
                                        <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #e2e8f0;">
                                            <h4 style="color: #4a5568; margin-bottom: 10px;">最新记录</h4>
                                            ${this.getLatestRecords(memberData)}
                                        </div>
                                    ` : '<p style="color: #718096; text-align: center; margin-top: 15px;">暂无记录</p>'}
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', overviewHTML);
    }

    // 获取最新记录
    getLatestRecords(memberData) {
        const allRecords = [];
        
        // 收集所有记录
        memberData.bloodPressure.forEach(record => {
            allRecords.push({ ...record, type: '血压', category: 'bloodPressure' });
        });
        memberData.medication.forEach(record => {
            allRecords.push({ ...record, type: '用药', category: 'medication' });
        });
        memberData.symptoms.forEach(record => {
            allRecords.push({ ...record, type: '症状', category: 'symptoms' });
        });
        
        // 按时间排序，取最新的3条
        const latestRecords = allRecords
            .sort((a, b) => new Date(b.time) - new Date(a.time))
            .slice(0, 3);
        
        if (latestRecords.length === 0) return '<p style="color: #718096;">暂无记录</p>';
        
        return latestRecords.map(record => {
            const time = new Date(record.time).toLocaleString('zh-CN');
            let content = '';
            
            switch (record.category) {
                case 'bloodPressure':
                    content = `${record.systolic}/${record.diastolic} mmHg`;
                    break;
                case 'medication':
                    content = `${record.name} ${record.dosage}`;
                    break;
                case 'symptoms':
                    content = `${record.type} (${record.severity})`;
                    break;
            }
            
            // 检查是否有设备信息
            const deviceInfo = record.deviceId ? ` • 设备: ${record.deviceId.split('_')[2] || '未知'}` : '';
            
            return `
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid #f7fafc;">
                    <div>
                        <span style="color: #4a5568; font-weight: 600;">${record.type}</span>
                        <span style="color: #718096; margin-left: 10px;">${content}</span>
                        ${deviceInfo ? `<span style="color: #9ca3af; font-size: 0.75rem; margin-left: 8px;">${deviceInfo}</span>` : ''}
                    </div>
                    <span style="color: #a0aec0; font-size: 0.8rem;">${time}</span>
                </div>
            `;
        }).join('');
    }
}

// 全局变量
let healthSystem;

// 初始化系统
document.addEventListener('DOMContentLoaded', function() {
    healthSystem = new HealthRecordSystem();
});

// Service Worker 注册
if ('serviceWorker' in navigator) {
    window.addEventListener('load', function() {
        navigator.serviceWorker.register('sw.js')
            .then(function(registration) {
                console.log('ServiceWorker registration successful');
            }, function(err) {
                console.log('ServiceWorker registration failed: ', err);
            });
    });
}

// 防止表单重复提交
let formSubmitting = false;
document.addEventListener('submit', function(e) {
    if (formSubmitting) {
        e.preventDefault();
        return false;
    }
    formSubmitting = true;
    setTimeout(() => {
        formSubmitting = false;
    }, 1000);
});

// 页面可见性 API - 自动保存提醒
document.addEventListener('visibilitychange', function() {
    if (document.hidden) {
        // 页面隐藏时保存当前状态
        localStorage.setItem('lastActiveTime', Date.now());
    } else {
        // 页面重新显示时检查数据
        if (healthSystem) {
            healthSystem.updateMemberStats();
        }
    }
});

// 错误处理
window.addEventListener('error', function(e) {
    console.error('Application error:', e.error);
    // 可以在这里添加错误上报逻辑
});

// 在线/离线状态检测
window.addEventListener('online', function() {
    console.log('应用已连接到网络');
});

window.addEventListener('offline', function() {
    console.log('应用已离线');
});

// 添加CSS样式到头部
const additionalStyles = `
<style>
.bp-status {
    padding: 4px 8px;
    border-radius: 12px;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
}

.bp-normal { background: #c6f6d5; color: #22543d; }
.bp-elevated { background: #fef5e7; color: #744210; }
.bp-stage1 { background: #fed7d7; color: #742a2a; }
.bp-stage2 { background: #fed7d7; color: #742a2a; }
.bp-stage3 { background: #fed7d7; color: #742a2a; }

.severity-轻微 { color: #38a169; }
.severity-中等 { color: #d69e2e; }
.severity-严重 { color: #e53e3e; }
.severity-非常严重 { color: #9b2c2c; font-weight: bold; }

.toast {
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 2000;
    pointer-events: none;
}

/* 微信导航提示样式 */
#wechatHint {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    background: #ff6b6b;
    color: white;
    padding: 8px 15px;
    text-align: center;
    font-size: 14px;
    z-index: 9999;
    box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    transition: opacity 0.5s ease;
}

/* 改进的记录表格样式 */
.records-table {
    max-height: 400px;
    overflow-y: auto;
    border-radius: var(--border-radius-sm);
    box-shadow: var(--shadow-sm);
}

.records-table table {
    width: 100%;
    border-collapse: collapse;
    background: white;
}

.records-table th,
.records-table td {
    padding: 12px;
    text-align: left;
    border-bottom: 1px solid var(--border-color);
}

.records-table th {
    background: var(--bg-light);
    font-weight: 600;
    color: var(--text-primary);
    position: sticky;
    top: 0;
    z-index: 10;
}

.records-table tr:hover {
    background: var(--bg-light);
}

/* 空状态样式 */
.empty-state {
    text-align: center;
    padding: 40px 20px;
    color: var(--text-muted);
    font-style: italic;
}

/* 删除按钮样式 */
.delete-btn {
    background: var(--danger-color);
    color: white;
    border: none;
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 0.8rem;
    cursor: pointer;
    transition: all 0.3s ease;
}

.delete-btn:hover {
    background: #c53030;
    transform: translateY(-1px);
}
</style>
`;

document.head.insertAdjacentHTML('beforeend', additionalStyles);
